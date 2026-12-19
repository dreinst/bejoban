import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { voidTransaksiTx } from "../src/features/kasir/server/void-tx";
import { GalatStok } from "../src/features/stok/fifo";
import { opsiTransaksiStok } from "../src/features/stok/mutasi";

const url = process.env.DATABASE_URL_UJI;

describe("void dengan banyak batch historis di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient, sesi: Sesi;
  let cabang: number, kategori: number, produk: number, nota: number, batchAsal: number, batchLama: number;

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
    const kode = randomUUID().slice(0, 8);
    const passwordHash = (await db.pengguna.findFirstOrThrow()).passwordHash;
    cabang = (await db.cabang.create({ data: { kode: kode.slice(0, 5), nama: `Void ${kode}`, alamat: "Fixture otomatis" } })).id;
    const admin = await db.pengguna.create({ data: { username: `void.batch.${kode}`, passwordHash, peran: "admin", cabangId: cabang } });
    sesi = { uid: admin.id, username: admin.username, peran: "admin", cabangId: cabang };
    kategori = (await db.kategori.create({ data: { nama: `Void ${kode}`, tipe: "barang", pakaiStok: true } })).id;
    produk = (await db.produk.create({ data: { kode: `VOID-${kode}`, nama: "Barang void batch historis", kategoriId: kategori } })).id;
    await db.stokCabang.create({ data: { produkId: produk, cabangId: cabang, jumlah: 3 } });
    await db.batchStok.createMany({ data: Array.from({ length: 500 }, () => ({
      produkId: produk, cabangId: cabang, jumlahAwal: 1, sisa: 0, hargaBeli: 50000, hargaJual: 100000, tanggalMasuk: new Date("2025-01-01Z"),
    })) });
    batchLama = (await db.batchStok.findFirstOrThrow({ where: { produkId: produk }, orderBy: { id: "desc" } })).id;
    batchAsal = (await db.batchStok.create({ data: { produkId: produk, cabangId: cabang, jumlahAwal: 1, sisa: 1, hargaBeli: 50000, hargaJual: 100000, tanggalMasuk: new Date("2026-01-01Z") } })).id;
    await db.batchStok.create({ data: { produkId: produk, cabangId: cabang, jumlahAwal: 2, sisa: 2, hargaBeli: 60000, hargaJual: 120000, tanggalMasuk: new Date("2026-02-01Z") } });
    nota = (await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, {
      metodeBayar: "tunai", perkiraanTotal: "100000", idempotencyKey: randomUUID(), baris: [{ produkId: produk, jumlah: 1 }],
    }), opsiTransaksiStok)).hasil.id;
  });

  after(async () => {
    if (!db) return;
    if (sesi) {
      await db.tinjauanTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.detailTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.logAktivitas.deleteMany({ where: { penggunaId: sesi.uid } });
      await db.transaksi.deleteMany({ where: { penggunaId: sesi.uid } });
    }
    if (produk) {
      await db.bukuStok.deleteMany({ where: { produkId: produk } });
      await db.batchStok.deleteMany({ where: { produkId: produk } });
      await db.stokCabang.deleteMany({ where: { produkId: produk } });
      await db.produk.delete({ where: { id: produk } });
    }
    if (kategori) await db.kategori.delete({ where: { id: kategori } });
    if (cabang) await db.nomorUrut.deleteMany({ where: { cabangId: cabang } });
    if (sesi) await db.pengguna.delete({ where: { id: sesi.uid } });
    if (cabang) await db.cabang.delete({ where: { id: cabang } });
    await db.$disconnect();
  });

  it("batch habis yang tidak terkait nota tetap dapat dikunci transaksi lain selama void berjalan", async () => {
    const batal = new Error("rollback pemeriksaan kunci void");
    await assert.rejects(db.$transaction(async (tx) => {
      await voidTransaksiTx(tx, sesi, nota, { alasan: "Uji batch historis" });
      const bebas = await db.$transaction((lain) => lain.$queryRaw<{ id: number }[]>`
        SELECT id FROM batch_stok WHERE id = ${batchLama} FOR UPDATE NOWAIT`, opsiTransaksiStok);
      assert.equal(Number(bebas[0]?.id), batchLama);
      // Batch asal tetap terkunci sampai transaksi void selesai, termasuk ketika sebelumnya sisa 0.
      await assert.rejects(db.$transaction((lain) => lain.$queryRaw`
        SELECT id FROM batch_stok WHERE id = ${batchAsal} FOR UPDATE NOWAIT`, opsiTransaksiStok),
      (e) => e instanceof Error && e.message.includes("3572"));
      assert.equal((await tx.batchStok.findUniqueOrThrow({ where: { id: batchAsal } })).sisa, 1);
      assert.equal((await tx.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId: produk, cabangId: cabang } } })).jumlah, 3);
      assert.equal(await tx.batchStok.count({ where: { produkId: produk, sisa: 0 } }), 500);
      assert.equal(await tx.bukuStok.count({ where: { produkId: produk, tipe: "void" } }), 1);
      throw batal;
    }, { ...opsiTransaksiStok, timeout: 15000 }), (e) => e === batal);
    assert.equal((await db.transaksi.findUniqueOrThrow({ where: { id: nota } })).status, "selesai");
  });

  it("tetap menolak void ketika saldo stok tidak cocok dengan jumlah sisa batch", async () => {
    await assert.rejects(db.$transaction(async (tx) => {
      await tx.stokCabang.update({ where: { produkId_cabangId: { produkId: produk, cabangId: cabang } }, data: { jumlah: 99 } });
      await voidTransaksiTx(tx, sesi, nota, { alasan: "Uji saldo tidak konsisten" });
    }, opsiTransaksiStok), (e) => e instanceof GalatStok && e.message.includes("konsisten"));
    assert.equal((await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId: produk, cabangId: cabang } } })).jumlah, 2);
    assert.equal((await db.batchStok.findUniqueOrThrow({ where: { id: batchAsal } })).sisa, 0);
    assert.equal(await db.bukuStok.count({ where: { produkId: produk, tipe: "void" } }), 0);
  });
});
