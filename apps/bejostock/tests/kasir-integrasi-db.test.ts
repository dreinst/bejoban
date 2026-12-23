import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { voidTransaksiTx } from "../src/features/kasir/server/void-tx";
import { ambilLaporan } from "../src/features/laporan/server/query";
import { ambilLog } from "../src/features/log/server/query";
import { tanggalWIB } from "../src/lib/waktu";
import { opsiTransaksiStok } from "../src/features/stok/mutasi";

const url = process.env.DATABASE_URL_UJI;
describe("integrasi kasir, stok, tinjauan, laporan dan log di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("menyelaraskan penjualan dua batch dan jasa berdiskon sampai void tanpa menghilangkan jejak", async () => {
    const batal = new Error("rollback integrasi kasir");
    await assert.rejects(db.$transaction(async (tx) => {
      const kode = randomUUID().slice(0, 8);
      const c = await tx.cabang.create({ data: { kode: kode.slice(0, 5), nama: `Integrasi ${kode}`, alamat: "Fixture" } });
      const admin = await tx.pengguna.create({ data: { username: `integrasi.${kode}`, passwordHash: "fixture", peran: "admin", cabangId: c.id } });
      const owner = await tx.pengguna.create({ data: { username: `integrasi.owner.${kode}`, passwordHash: "fixture", peran: "owner" } });
      const pelaku = { uid: admin.id, username: admin.username, peran: "admin" as const, cabangId: c.id };
      const sesiOwner = { uid: owner.id, username: owner.username, peran: "owner" as const, cabangId: null };
      const kb = await tx.kategori.create({ data: { nama: `Integrasi B ${kode}`, tipe: "barang", pakaiStok: true } });
      const kj = await tx.kategori.create({ data: { nama: `Integrasi J ${kode}`, tipe: "jasa", pakaiStok: false } });
      const barang = await tx.produk.create({ data: { kode: `IG-B-${kode}`, nama: "Barang integrasi", kategoriId: kb.id } });
      const jasa = await tx.produk.create({ data: { kode: `IG-J-${kode}`, nama: "Jasa integrasi", kategoriId: kj.id, hargaAcuan: 50000 } });
      const stok = await tx.stokCabang.create({ data: { produkId: barang.id, cabangId: c.id, jumlah: 3, batasMinimum: 1 } });
      const lama = await tx.batchStok.create({ data: { produkId: barang.id, cabangId: c.id, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date("2026-01-01Z") } });
      const baru = await tx.batchStok.create({ data: { produkId: barang.id, cabangId: c.id, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-02-01Z") } });
      const rentang = { dari: tanggalWIB(new Date(Date.now() - 86400000)), sampai: tanggalWIB(new Date(Date.now() + 86400000)) };
      const penjualan = await simpanTransaksiTx(tx, pelaku, c.id, {
        metodeBayar: "qris", perkiraanTotal: "243000", idempotencyKey: randomUUID(),
        baris: [{ produkId: barang.id, jumlah: 2 }, { produkId: jasa.id, jumlah: 1 }],
        diskon: { jenis: "nominal", nilai: "27000", alasan: "Promo integrasi" },
      });
      const id = penjualan.hasil.id;
      assert.equal((await tx.stokCabang.findUniqueOrThrow({ where: { id: stok.id } })).jumlah, 1);
      assert.ok(penjualan.event.some((e) => e.nama === "peringatan:baru"));
      assert.ok(penjualan.event.some((e) => e.nama === "tinjauan:baru"));
      assert.equal(await tx.peringatanStok.count({ where: { stokCabangId: stok.id, status: "aktif" } }), 1);
      assert.equal(await tx.bukuStok.count({ where: { produkId: jasa.id } }), 0);
      const detail = await tx.detailTransaksi.findMany({ where: { transaksiId: id }, orderBy: { id: "asc" } });
      assert.deepEqual(detail.map((d) => d.batchId), [lama.id, baru.id, null]);
      assert.deepEqual(detail.map((d) => d.subtotal.toString()), ["90000", "108000", "45000"]);
      const filter = { ...rentang, cabangId: c.id, kelompok: "harian" as const, halamanStok: 1 };
      const sebelum = await ambilLaporan(tx, sesiOwner, filter);
      assert.deepEqual(sebelum.penjualan.ringkasan, { nota: "1", penjualan: "243000", diskon: "27000", barang: "2", jasa: "1", subtotal: "270000" });
      assert.deepEqual(sebelum.stok.ringkasan, { masuk: "0", keluar: "2", bersih: "-2" });
      const voidNota = await voidTransaksiTx(tx, pelaku, id, { alasan: "Pembatalan uji integrasi" });
      assert.ok(voidNota.event.some((e) => e.nama === "peringatan:ditutup"));
      assert.equal((await tx.stokCabang.findUniqueOrThrow({ where: { id: stok.id } })).jumlah, 3);
      assert.deepEqual((await tx.batchStok.findMany({ where: { produkId: barang.id }, orderBy: { id: "asc" } })).map((b) => b.sisa), [1, 2]);
      assert.equal(await tx.peringatanStok.count({ where: { stokCabangId: stok.id, status: "aktif" } }), 0);
      assert.deepEqual((await tx.tinjauanTransaksi.findMany({ where: { transaksiId: id }, orderBy: { id: "asc" } })).map((t) => t.jenis), ["diskon", "void"]);
      const sesudah = await ambilLaporan(tx, sesiOwner, filter);
      assert.equal(sesudah.penjualan.ringkasan.nota, "0");
      assert.equal(sesudah.penjualan.ringkasan.penjualan, "0");
      assert.deepEqual(sesudah.stok.ringkasan, { masuk: "2", keluar: "2", bersih: "0" });
      assert.equal(sesudah.stok.baris[0].jual, "2"); assert.equal(sesudah.stok.baris[0].void, "2");
      const log = await ambilLog(tx, sesiOwner, { ...rentang, penggunaId: admin.id, halaman: 1 });
      assert.deepEqual(log.baris.map((l) => l.aksi), ["transaksi_dibatalkan", "transaksi_dibuat"]);
      assert.ok(!JSON.stringify(log).includes("sidikInput"));
      assert.ok(log.baris.every((l) => l.rincian.some((r) => r.nilai === penjualan.hasil.nomor)));
      throw batal;
    }, { ...opsiTransaksiStok, timeout: 20000 }), (e) => e === batal);
  });
});
