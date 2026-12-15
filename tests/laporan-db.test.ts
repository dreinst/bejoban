import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { ambilLaporan } from "../src/features/laporan/server/query";
import type { Sesi } from "../src/features/auth/peran";

const url = process.env.DATABASE_URL_UJI;
describe("laporan rekap di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("menjaga total nota dua batch, diskon, void, WIB, multi-cabang, bulanan, dan paginasi stok", async () => {
    const batal = new Error("rollback fixture laporan");
    await assert.rejects(db.$transaction(async (tx) => {
      const kode = randomUUID().slice(0, 8);
      const hash = (await tx.pengguna.findFirstOrThrow()).passwordHash;
      const a = await tx.cabang.create({ data: { kode: kode.slice(0, 4) + "A", nama: `A laporan ${kode}`, alamat: "Fixture" } });
      const b = await tx.cabang.create({ data: { kode: kode.slice(0, 4) + "B", nama: `B laporan ${kode}`, alamat: "Fixture" } });
      const owner = await tx.pengguna.create({ data: { username: `laporan.${kode}`, passwordHash: hash, peran: "owner" } });
      const sesi: Sesi = { uid: owner.id, username: owner.username, peran: "owner", cabangId: null };
      const kb = await tx.kategori.create({ data: { nama: `Laporan B ${kode}`, tipe: "barang", pakaiStok: true } });
      const kj = await tx.kategori.create({ data: { nama: `Laporan J ${kode}`, tipe: "jasa", pakaiStok: false } });
      const barang = await tx.produk.create({ data: { kode: `LP-B-${kode}`, nama: "Barang laporan", kategoriId: kb.id } });
      const jasa = await tx.produk.create({ data: { kode: `LP-J-${kode}`, nama: "Jasa laporan", kategoriId: kj.id } });
      const batch = await tx.batchStok.create({ data: { produkId: barang.id, cabangId: a.id, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 10, sisa: 6, tanggalMasuk: new Date("2008-01-01Z") } });
      const batch2 = await tx.batchStok.create({ data: { produkId: barang.id, cabangId: a.id, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 3, sisa: 2, tanggalMasuk: new Date("2008-02-01Z") } });
      const buat = (n: string, cabangId: number, waktu: string, total: number, status: "selesai" | "void" = "selesai") => tx.transaksi.create({ data: {
        nomor: `LP-${kode}-${n}`, cabangId, penggunaId: owner.id, channel: "toko", metodeBayar: "tunai", total, status,
        idempotencyKey: randomUUID(), waktuTransaksi: new Date(waktu),
      } });
      const n1 = await buat("1", a.id, "2008-12-13T17:00:00Z", 378000);
      await tx.detailTransaksi.createMany({ data: [
        { transaksiId: n1.id, produkId: barang.id, batchId: batch.id, jumlah: 2, hargaSatuan: 100000, hargaAsli: 100000, diskon: 20000, subtotal: 180000 },
        { transaksiId: n1.id, produkId: barang.id, batchId: batch2.id, jumlah: 1, hargaSatuan: 120000, hargaAsli: 120000, diskon: 12000, subtotal: 108000 },
        { transaksiId: n1.id, produkId: jasa.id, jumlah: 2, hargaSatuan: 50000, hargaAsli: 50000, diskon: 10000, subtotal: 90000 },
      ] });
      for (const [n, c, waktu, total, status, jumlah, batchId] of [
        ["2", a.id, "2008-12-14T16:59:59.999Z", 50000, "selesai", 1, null],
        ["B", b.id, "2008-12-14T03:00:00Z", 200000, "selesai", 2, batch.id],
        ["V", a.id, "2008-12-14T04:00:00Z", 100000, "void", 1, batch.id],
        ["PRE", a.id, "2008-12-13T16:59:59.999Z", 21000, "selesai", 1, null],
        ["POST", a.id, "2008-12-14T17:00:00Z", 30000, "selesai", 1, null],
      ] as const) {
        const nota = await buat(n, c, waktu, total, status);
        await tx.detailTransaksi.create({ data: { transaksiId: nota.id, produkId: batchId ? barang.id : jasa.id, batchId, jumlah, hargaSatuan: total / jumlah, hargaAsli: total / jumlah, subtotal: total } });
      }
      const mutasi = (cabangId: number, waktu: string, perubahan: number, tipe: "masuk" | "jual" | "void" | "opname" | "transfer") => ({ cabangId, waktu: new Date(waktu), perubahan, tipe, produkId: barang.id, saldoAkhir: 0 });
      await tx.bukuStok.createMany({ data: [
        mutasi(a.id, "2008-12-13T17:00:00Z", 10, "masuk"), mutasi(a.id, "2008-12-14T03:00:00Z", -3, "jual"),
        mutasi(a.id, "2008-12-14T04:00:00Z", 1, "void"), mutasi(a.id, "2008-12-14T16:59:59.999Z", -2, "opname"),
        mutasi(a.id, "2008-12-14T17:00:00Z", 4, "transfer"), mutasi(a.id, "2008-12-13T16:59:59.999Z", 100, "masuk"),
        mutasi(b.id, "2008-12-14T03:00:00Z", 5, "masuk"), mutasi(b.id, "2008-12-14T04:00:00Z", -2, "jual"),
      ] });
      const filter = { dari: "2008-12-14", sampai: "2008-12-14", kelompok: "harian" as const, halamanStok: 1 };
      const r = await ambilLaporan(tx, sesi, filter);
      assert.deepEqual(r.penjualan.ringkasan, { nota: "3", penjualan: "628000", diskon: "42000", barang: "5", jasa: "3", subtotal: "670000" });
      assert.equal(r.penjualan.baris.length, 2);
      assert.ok(r.penjualan.baris.every((row) => row.periode === "2008-12-14"));
      assert.deepEqual(r.stok.ringkasan, { masuk: "16", keluar: "7", bersih: "9" });
      assert.equal(r.stok.baris.find((s) => s.cabangId === a.id)?.jual, "3");
      assert.equal(r.stok.baris.find((s) => s.cabangId === a.id)?.void, "1");
      const perCabang = await ambilLaporan(tx, sesi, { ...filter, cabangId: a.id });
      assert.equal(perCabang.penjualan.ringkasan.penjualan, "428000");
      assert.equal(perCabang.stok.ringkasan.bersih, "6");
      const bulan = await ambilLaporan(tx, sesi, { ...filter, kelompok: "bulanan", dari: "2008-12-13", sampai: "2008-12-15" });
      assert.equal(bulan.penjualan.baris.length, 2);
      assert.ok(bulan.penjualan.baris.every((row) => row.periode === "2008-12"));
      assert.equal(bulan.penjualan.ringkasan.penjualan, "679000");
      const kosong = await ambilLaporan(tx, sesi, { ...filter, dari: "2009-02-01", sampai: "2009-02-01" });
      assert.equal(kosong.penjualan.ringkasan.penjualan, "0");
      assert.equal(kosong.stok.meta.total, 0);
      for (let i = 0; i < 21; i++) {
        const p = await tx.produk.create({ data: { kode: `LP-${kode}-${i}`, nama: `Pagination ${i}`, kategoriId: kb.id } });
        await tx.bukuStok.create({ data: { produkId: p.id, cabangId: a.id, tipe: "opname", perubahan: 1, saldoAkhir: 1, waktu: new Date("2008-12-14T05:00:00Z") } });
      }
      const pertama = await ambilLaporan(tx, sesi, filter);
      const akhir = await ambilLaporan(tx, sesi, { ...filter, halamanStok: 999 });
      assert.equal(pertama.stok.meta.total, 23);
      assert.equal(pertama.stok.baris.length, 20);
      assert.equal(akhir.stok.meta.halaman, 2);
      assert.equal(akhir.stok.baris.length, 3);
      assert.deepEqual(akhir.stok.ringkasan, pertama.stok.ringkasan);
      assert.equal(akhir.stok.ringkasan.masuk, "37");
      assert.equal(new Set([...pertama.stok.baris, ...akhir.stok.baris].map((s) => `${s.cabangId}:${s.produkId}`)).size, 23);
      assert.doesNotThrow(() => JSON.stringify(akhir));
      throw batal;
    }, { timeout: 20000 }), (e) => e === batal);
  });
});
