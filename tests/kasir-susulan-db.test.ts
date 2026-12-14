import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import type { InputTransaksi } from "../src/features/kasir/tipe";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { hasilSebelumnya } from "../src/features/kasir/server/hasil-sebelumnya";
import { daftarTransaksi, detailTransaksi } from "../src/features/kasir/server/query-transaksi";
import { voidTransaksiTx } from "../src/features/kasir/server/void-tx";
import { eksporPenjualan } from "../src/features/kasir/server/query-ekspor";
import { GalatStok } from "../src/features/stok/fifo";

const url = process.env.DATABASE_URL_UJI;
describe("nota susulan atomik di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient, sesi: Sesi;
  let cabang: number, barang: number, jasa: number;
  const kategori: number[] = [], produk: number[] = [];
  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
    const kode = randomUUID().slice(0, 8);
    const hash = (await db.pengguna.findFirstOrThrow()).passwordHash;
    cabang = (await db.cabang.create({ data: { kode: kode.slice(0, 5), nama: `Susulan ${kode}`, alamat: "Fixture otomatis" } })).id;
    const a = await db.pengguna.create({ data: { username: `uji.susulan.${kode}`, passwordHash: hash, peran: "admin", cabangId: cabang } });
    sesi = { uid: a.id, username: a.username, peran: "admin", cabangId: cabang };
    for (const tipe of ["barang", "jasa"] as const) {
      const k = await db.kategori.create({ data: { nama: `Susulan ${tipe} ${kode}`, tipe, pakaiStok: tipe === "barang" } });
      kategori.push(k.id);
      const p = await db.produk.create({ data: { kode: `SUS-${tipe}-${kode}`, nama: `Uji ${tipe}`, kategoriId: k.id, hargaAcuan: tipe === "barang" ? 120000 : 50000 } });
      produk.push(p.id);
    }
    [barang, jasa] = produk;
    await db.stokCabang.create({ data: { produkId: barang, cabangId: cabang, jumlah: 4 } });
    await db.batchStok.createMany({ data: [
      { produkId: barang, cabangId: cabang, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-01-01Z") },
      { produkId: barang, cabangId: cabang, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-03-01Z") },
    ] });
  });
  after(async () => {
    if (!db) return;
    if (sesi) {
      await db.tinjauanTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.detailTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.logAktivitas.deleteMany({ where: { penggunaId: sesi.uid } });
      await db.transaksi.deleteMany({ where: { penggunaId: sesi.uid } });
    }
    await db.bukuStok.deleteMany({ where: { produkId: { in: produk } } });
    await db.batchStok.deleteMany({ where: { produkId: { in: produk } } });
    await db.stokCabang.deleteMany({ where: { produkId: { in: produk } } });
    await db.produk.deleteMany({ where: { id: { in: produk } } });
    await db.kategori.deleteMany({ where: { id: { in: kategori } } });
    if (cabang) await db.nomorUrut.deleteMany({ where: { cabangId: cabang } });
    if (sesi) await db.pengguna.delete({ where: { id: sesi.uid } });
    if (cabang) await db.cabang.delete({ where: { id: cabang } });
    await db.$disconnect();
  });
  const input = (): InputTransaksi => ({ metodeBayar: "tunai", perkiraanTotal: "150000", idempotencyKey: randomUUID(),
    baris: [{ produkId: barang, jumlah: 1 }, { produkId: jasa, jumlah: 1 }],
    susulan: { nomorManual: "MAN-001", waktuTransaksi: "2026-01-15T10:00:00+07:00", alasan: "Koneksi terputus" },
  });

  it("tidak mengambil batch yang belum masuk pada waktu penjualan asli", async () => {
    await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, { ...input(), baris: [{ produkId: barang, jumlah: 3 }], perkiraanTotal: "320000" }), { timeout: 15000 }), (e) => e instanceof GalatStok && e.message.includes("waktu nota"));
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 4);
    assert.equal(await db.transaksi.count({ where: { penggunaId: sesi.uid } }), 0);
  });

  it("dua UUID dengan nomor manual sama hanya membuat satu nota dan satu pengurangan stok", async () => {
    const kiriman = [input(), input()];
    const hasil = await Promise.allSettled(kiriman.map((i) => db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, i), { timeout: 15000 })));
    assert.equal(hasil.filter((r) => r.status === "fulfilled").length, 1);
    const gagal = hasil.find((r) => r.status === "rejected");
    assert.ok(gagal?.status === "rejected" && gagal.reason.code === "P2002");
    const index = hasil.findIndex((r) => r.status === "fulfilled");
    const sukses = hasil[index];
    assert.ok(sukses.status === "fulfilled");
    const { hasil: notaBaru, event } = sukses.value;
    assert.ok(event.some((e) => e.nama === "tinjauan:baru"));
    const nota = await detailTransaksi(db, sesi, notaBaru.id);
    assert.equal(nota?.nomorManual, "MAN-001");
    assert.equal((await daftarTransaksi(db, sesi, { halaman: 1, q: "MAN-001" })).meta.total, 1);
    assert.equal(nota.alasanSusulan, "Koneksi terputus");
    assert.equal(nota.waktuTransaksi, "2026-01-15T03:00:00.000Z");
    assert.ok(nota.dicatatPada && +new Date(nota.dicatatPada) > +new Date(nota.waktuTransaksi));
    assert.equal(nota.detail.find((d) => d.batchId)?.hargaSatuan, "100000");
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 3);
    assert.equal(await db.stokCabang.count({ where: { produkId: jasa } }), 0);
    assert.deepEqual(await hasilSebelumnya(db, sesi, cabang, kiriman[index]), notaBaru);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: notaBaru.id, jenis: "susulan" } }), 1);
    const csv = await eksporPenjualan(db, sesi, { dari: "2026-01-15", sampai: "2026-01-15", status: "selesai" });
    assert.ok(csv.includes("2026-01-15T10:00:00+07:00"));
    await db.$transaction((tx) => voidTransaksiTx(tx, sesi, notaBaru.id, { alasan: "Uji pembatalan susulan" }));
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 4);
    // Referensi nota asli tetap unik meskipun nota sistem sudah dibatalkan.
    await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, input())), (e: unknown) => typeof e === "object" && e !== null && "code" in e && e.code === "P2002");
  });
});
