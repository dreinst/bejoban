import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { eksporPenjualan } from "../src/features/kasir/server/query-ekspor";
import { GalatApi } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
describe("ekspor kasir di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("menjaga batas hari WIB, status void, rincian FIFO dan lingkup cabang", async () => {
    const batal = new Error("rollback fixture ekspor");
    await assert.rejects(db.$transaction(async (tx) => {
      const kode = randomUUID().slice(0, 8);
      const hash = (await tx.pengguna.findFirstOrThrow()).passwordHash;
      const cabang = await tx.cabang.create({ data: { kode: kode.slice(0, 5), nama: `CSV ${kode}`, alamat: "Fixture otomatis" } });
      const admin = await tx.pengguna.create({ data: { username: `csv.${kode}`, passwordHash: hash, peran: "admin", cabangId: cabang.id } });
      const sesi: Sesi = { uid: admin.id, username: admin.username, peran: "admin", cabangId: cabang.id };
      const lain = await tx.cabang.findFirstOrThrow({ where: { id: { not: cabang.id } } });
      const kb = await tx.kategori.create({ data: { nama: `CSV barang ${kode}`, tipe: "barang", pakaiStok: true } });
      const kj = await tx.kategori.create({ data: { nama: `CSV jasa ${kode}`, tipe: "jasa", pakaiStok: false } });
      const b = await tx.produk.create({ data: { kode: `CSV-B-${kode}`, nama: "Barang CSV", kategoriId: kb.id, hargaAcuan: 120000 } });
      const j = await tx.produk.create({ data: { kode: `CSV-J-${kode}`, nama: "Jasa CSV", kategoriId: kj.id, hargaAcuan: 50000 } });
      await tx.stokCabang.create({ data: { produkId: b.id, cabangId: sesi.cabangId!, jumlah: 3 } });
      await tx.batchStok.createMany({ data: [
        { produkId: b.id, cabangId: sesi.cabangId!, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2011-01-01Z") },
        { produkId: b.id, cabangId: sesi.cabangId!, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date("2011-02-01Z") },
      ] });
      const { hasil } = await simpanTransaksiTx(tx, sesi, sesi.cabangId!, { metodeBayar: "tunai", perkiraanTotal: "378000", idempotencyKey: randomUUID(),
        baris: [{ produkId: b.id, jumlah: 3 }, { produkId: j.id, jumlah: 2 }], diskon: { jenis: "persen", nilai: "10", alasan: "Uji ekspor" } });
      await tx.transaksi.update({ where: { id: hasil.id }, data: { waktuTransaksi: new Date("2011-12-13T17:00:00Z") } });
      const tambah = (waktu: string, cabangId: number, status: "selesai" | "void" = "selesai") => tx.transaksi.create({ data: {
        nomor: `CSV-${randomUUID().slice(0, 20)}`, cabangId, penggunaId: sesi.uid, channel: "toko", metodeBayar: "tunai", total: 50000,
        idempotencyKey: randomUUID(), waktuTransaksi: new Date(waktu), status,
        detail: { create: { produkId: j.id, jumlah: 1, hargaSatuan: 50000, hargaAsli: 50000, subtotal: 50000 } },
      } });
      await tambah("2011-12-14T16:59:59.999Z", sesi.cabangId!, "void");
      await tambah("2011-12-14T17:00:00Z", sesi.cabangId!);
      await tambah("2011-12-13T16:59:59.999Z", sesi.cabangId!);
      await tambah("2011-12-14T00:00:00Z", lain.id);
      const filter = { dari: "2011-12-14", sampai: "2011-12-14", status: "selesai" as const };
      const csv = await eksporPenjualan(tx, sesi, filter);
      const lines = csv.trimEnd().split("\r\n");
      assert.equal(lines.length, 4);
      assert.ok(lines.slice(1).every((l) => l.includes(",2011-12-14T00:00:00+07:00,")));
      assert.ok(csv.includes(",2,100000,20000,180000\r\n"));
      assert.ok(csv.includes(",1,120000,12000,108000\r\n"));
      assert.ok(csv.includes(",jasa,,,"));
      assert.ok(csv.includes(",,2,50000,10000,90000\r\n"));
      assert.equal((await eksporPenjualan(tx, sesi, { ...filter, status: "semua" })).trimEnd().split("\r\n").length, 5);
      const voidCsv = await eksporPenjualan(tx, sesi, { ...filter, status: "void" });
      assert.equal(voidCsv.trimEnd().split("\r\n").length, 2);
      assert.ok(voidCsv.includes("2011-12-14T23:59:59+07:00"));
      assert.equal((await eksporPenjualan(tx, { ...sesi, peran: "owner", cabangId: null }, filter)).trimEnd().split("\r\n").length, 5);
      assert.equal((await eksporPenjualan(tx, { ...sesi, peran: "owner", cabangId: null }, { ...filter, cabangId: lain.id })).trimEnd().split("\r\n").length, 2);
      await assert.rejects(eksporPenjualan(tx, sesi, { ...filter, cabangId: lain.id }), (e) => e instanceof GalatApi && e.status === 403);
      throw batal;
    }, { timeout: 15000 }), (e) => e === batal);
  });
});
