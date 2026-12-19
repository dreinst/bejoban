import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { hasilSebelumnya } from "../src/features/kasir/server/hasil-sebelumnya";
import { voidTransaksiTx } from "../src/features/kasir/server/void-tx";
import { detailTransaksi } from "../src/features/kasir/server/query-transaksi";
import type { Sesi } from "../src/features/auth/peran";
import type { InputTransaksi } from "../src/features/kasir/tipe";
import { GalatApi } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
describe("diskon dan void atomik di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let sesi: Sesi;
  let barang: number;
  let jasa: number;
  const cabang: number[] = [], kategori: number[] = [], produk: number[] = [];
  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
    const kode = randomUUID().slice(0, 8);
    const hash = (await db.pengguna.findFirstOrThrow()).passwordHash;
    for (const suffix of ["A", "B"]) {
      const c = await db.cabang.create({ data: { kode: kode.slice(0, 4) + suffix, nama: `Uji ${kode} ${suffix}`, alamat: "Fixture otomatis" } });
      cabang.push(c.id);
    }
    const admin = await db.pengguna.create({ data: { username: `uji.diskon.${kode}`, passwordHash: hash, peran: "admin", cabangId: cabang[0] } });
    sesi = { uid: admin.id, username: admin.username, peran: "admin", cabangId: cabang[0] };
    for (const tipe of ["barang", "jasa"] as const) {
      const k = await db.kategori.create({ data: { nama: `Uji ${tipe} ${kode}`, tipe, pakaiStok: tipe === "barang" } });
      kategori.push(k.id);
      const p = await db.produk.create({ data: { kode: `UJI-${tipe}-${kode}`, nama: `Uji ${tipe}`, kategoriId: k.id, hargaAcuan: tipe === "barang" ? 120000 : 50000 } });
      produk.push(p.id);
    }
    [barang, jasa] = produk;
    await db.stokCabang.create({ data: { produkId: barang, cabangId: cabang[0], jumlah: 3 } });
    await db.batchStok.createMany({ data: [
      { produkId: barang, cabangId: cabang[0], hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-01-01Z") },
      { produkId: barang, cabangId: cabang[0], hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date("2026-02-01Z") },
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
    await db.nomorUrut.deleteMany({ where: { cabangId: { in: cabang } } });
    if (sesi) await db.pengguna.delete({ where: { id: sesi.uid } });
    await db.cabang.deleteMany({ where: { id: { in: cabang } } });
    await db.$disconnect();
  });

  const input = (): InputTransaksi => ({ metodeBayar: "tunai", perkiraanTotal: "378000", idempotencyKey: randomUUID(),
    baris: [{ produkId: barang, jumlah: 3 }, { produkId: jasa, jumlah: 2 }], diskon: { jenis: "persen", nilai: "10", alasan: "Promo nota" } });
  const konflik = (e: unknown) => e instanceof GalatApi && e.status === 409;

  it("membatalkan seluruh perubahan stok ketika diskon atau total salah", async () => {
    const batches = { where: { produkId: barang }, orderBy: { id: "asc" as const }, select: { id: true, sisa: true } };
    const sebelum = await db.batchStok.findMany(batches);
    for (const ubah of [
      { diskon: { jenis: "nominal" as const, nilai: "420001", alasan: "Promo" }, status: 422 },
      { diskon: { jenis: "nominal" as const, nilai: "420000", alasan: "Promo" }, perkiraanTotal: "0", status: 422 },
      { diskon: { jenis: "persen" as const, nilai: "100", alasan: "Promo" }, perkiraanTotal: "0", status: 422 },
      { diskon: { jenis: "persen" as const, nilai: "10", alasan: " " }, status: 422 },
      { perkiraanTotal: "1", status: 409 },
    ]) {
      const { status, ...perubahan } = ubah;
      await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang[0], { ...input(), ...perubahan }), { timeout: 15000 }),
        (e) => e instanceof GalatApi && e.status === status);
      assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 3);
      assert.deepEqual(await db.batchStok.findMany(batches), sebelum);
      assert.equal(await db.transaksi.count({ where: { penggunaId: sesi.uid } }), 0);
      assert.equal(await db.bukuStok.count({ where: { produkId: barang } }), 0);
      assert.equal(await db.tinjauanTransaksi.count({ where: { transaksi: { penggunaId: sesi.uid } } }), 0);
    }
  });

  it("diskon campuran, replay, akses cabang, dan void paralel tidak menggandakan stok", async () => {
    const kiriman = input();
    const { hasil, event } = await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang[0], kiriman), { timeout: 15000 });
    assert.equal(hasil.subtotal, "420000");
    assert.equal(hasil.diskon, "42000");
    assert.equal(hasil.total, "378000");
    assert.ok(event.some((e) => e.nama === "tinjauan:baru"));
    const nota = await detailTransaksi(db, sesi, hasil.id);
    assert.equal(nota?.detail.length, 3);
    assert.deepEqual(nota.detail.map((d) => d.diskon), ["20000", "12000", "10000"]);
    assert.deepEqual(nota.detail.map((d) => d.hargaSatuan), ["100000", "120000", "50000"]);
    assert.equal(nota.detail.reduce((n, d) => n + Number(d.subtotal), 0), 378000);
    assert.deepEqual(await hasilSebelumnya(db, sesi, cabang[0], { ...kiriman, baris: [...kiriman.baris].reverse() }), hasil);
    await assert.rejects(hasilSebelumnya(db, sesi, cabang[0], { ...kiriman, diskon: { ...kiriman.diskon!, alasan: "Berbeda" } }), konflik);
    await assert.rejects(hasilSebelumnya(db, sesi, cabang[0], { ...kiriman, diskon: { jenis: "nominal", nilai: "42000", alasan: "Promo nota" } }), konflik);
    await assert.rejects(db.$transaction((tx) => voidTransaksiTx(tx, { ...sesi, cabangId: cabang[1] }, hasil.id, { alasan: "Salah cabang" })), (e) => e instanceof GalatApi && e.status === 404);
    const sebelum = await db.batchStok.findMany({ where: { produkId: barang }, orderBy: { id: "asc" } });
    assert.deepEqual(sebelum.map((b) => b.sisa), [0, 0]);
    // Harga batch dapat berubah setelah nota dibuat. Void mengembalikan kuantitas tanpa menimpa harga baru.
    await db.batchStok.update({ where: { id: sebelum[0].id }, data: { hargaJual: 130000 } });
    const hasilVoid = await Promise.all([1, 2].map(() => db.$transaction((tx) => voidTransaksiTx(tx, sesi, hasil.id, { alasan: "Nota salah input" }), { timeout: 15000 })));
    assert.deepEqual(hasilVoid.map((v) => v.hasil.sudahVoid).sort(), [false, true]);
    const sesudah = await db.batchStok.findMany({ where: { produkId: barang }, orderBy: { id: "asc" } });
    assert.deepEqual(sesudah.map((b) => b.sisa), [2, 1]);
    assert.equal(sesudah[0].hargaJual.toString(), "130000");
    assert.deepEqual(sesudah.map((b) => b.tanggalMasuk), sebelum.map((b) => b.tanggalMasuk));
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 3);
    assert.equal(await db.bukuStok.count({ where: { produkId: barang, tipe: "void" } }), 2);
    assert.equal(await db.stokCabang.count({ where: { produkId: jasa } }), 0);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: hasil.id, jenis: "diskon" } }), 1);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: hasil.id, jenis: "void" } }), 1);
    assert.equal(await db.logAktivitas.count({ where: { penggunaId: sesi.uid, aksi: "transaksi_dibatalkan" } }), 1);
    await assert.rejects(hasilSebelumnya(db, sesi, cabang[0], kiriman), konflik);
  });

  it("menyimpan diskon nominal dengan sisa Rp1 dan void jasa tanpa mutasi stok", async () => {
    const { hasil } = await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang[0], {
      metodeBayar: "qris", perkiraanTotal: "1", idempotencyKey: randomUUID(), baris: [{ produkId: jasa, jumlah: 1 }],
      diskon: { jenis: "nominal", nilai: "49999", alasan: "Promo jasa" },
    }), { timeout: 15000 });
    assert.equal(hasil.diskon, "49999");
    assert.equal(hasil.total, "1");
    await db.$transaction((tx) => voidTransaksiTx(tx, { ...sesi, peran: "owner", cabangId: null }, hasil.id, { alasan: "Uji owner" }));
    assert.equal(await db.bukuStok.count({ where: { produkId: jasa } }), 0);
  });
});
