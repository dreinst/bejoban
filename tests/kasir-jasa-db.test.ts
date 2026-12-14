import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { daftarTransaksi, detailTransaksi } from "../src/features/kasir/server/query-transaksi";
import type { Sesi } from "../src/features/auth/peran";

const url = process.env.DATABASE_URL_UJI;

describe("nota campuran barang dan jasa di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("memecah barang FIFO, menyimpan jasa tanpa stok, dan menjaga harga historis nota", async () => {
    const batal = new Error("rollback fixture kasir jasa");
    await assert.rejects(db.$transaction(async (tx) => {
      const admin = await tx.pengguna.findFirstOrThrow({ where: { peran: "admin", aktif: true, cabangId: { not: null } } });
      const sesi: Sesi = { uid: admin.id, username: admin.username, peran: "admin", cabangId: admin.cabangId! };
      const kode = randomUUID().slice(0, 8);
      const katBarang = await tx.kategori.create({ data: { nama: `Uji barang ${kode}`, tipe: "barang", pakaiStok: true } });
      const katJasa = await tx.kategori.create({ data: { nama: `Uji jasa ${kode}`, tipe: "jasa", pakaiStok: false } });
      const barang = await tx.produk.create({ data: { kode: `UJI-B-${kode}`, nama: "Barang uji", kategoriId: katBarang.id, hargaAcuan: 120000 } });
      const jasa = await tx.produk.create({ data: { kode: `UJI-J-${kode}`, nama: "Jasa uji", kategoriId: katJasa.id, hargaAcuan: 50000 } });
      await tx.stokCabang.create({ data: { produkId: barang.id, cabangId: sesi.cabangId!, jumlah: 3 } });
      await tx.batchStok.createMany({ data: [
        { produkId: barang.id, cabangId: sesi.cabangId!, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-01-01T00:00:00Z") },
        { produkId: barang.id, cabangId: sesi.cabangId!, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date("2026-02-01T00:00:00Z") },
      ] });
      const { hasil } = await simpanTransaksiTx(tx, sesi, sesi.cabangId!, {
        metodeBayar: "tunai", perkiraanTotal: "420000", idempotencyKey: randomUUID(),
        baris: [{ produkId: barang.id, jumlah: 3 }, { produkId: jasa.id, jumlah: 2 }],
      });
      assert.equal(hasil.total, "420000");
      assert.equal(hasil.jumlahBarang, 3);
      assert.equal(hasil.jumlahJasa, 2);
      assert.equal((await tx.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId: barang.id, cabangId: sesi.cabangId! } } })).jumlah, 0);
      assert.equal(await tx.stokCabang.count({ where: { produkId: jasa.id } }), 0);
      assert.equal(await tx.bukuStok.count({ where: { produkId: jasa.id } }), 0);
      await tx.produk.update({ where: { id: jasa.id }, data: { hargaAcuan: 99000 } });
      const nota = await detailTransaksi(tx, sesi, hasil.id);
      assert.equal(nota?.detail.length, 3);
      assert.equal(nota.detail.find((d) => d.batchId === null)?.hargaSatuan, "50000");
      assert.equal((await daftarTransaksi(tx, sesi, { halaman: 1, q: hasil.nomor })).meta.total, 1);
      const lain = await tx.cabang.findFirstOrThrow({ where: { id: { not: sesi.cabangId! } } });
      assert.equal(await detailTransaksi(tx, { ...sesi, cabangId: lain.id }, hasil.id), null);
      throw batal;
    }, { timeout: 15000 }), (e) => e === batal);
  });
});
