// DATABASE_URL_UJI harus menunjuk MySQL lokal yang sudah di-migrate dan di-seed.
// Penjualan dalam tes ini selalu di-rollback, sehingga stok dan nota tidak berubah permanen.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { GalatApi } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;

describe("transaksi kasir di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("menyimpan detail sesuai batch FIFO dan mengurangi stok secara atomik", async () => {
    const admin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin", aktif: true, cabangId: { not: null } } });
    const cabangId = admin.cabangId!;
    const produk = await db.produk.findFirstOrThrow({
      where: {
        aktif: true,
        kategori: { aktif: true, tipe: "barang", pakaiStok: true },
        stokCabang: { some: { cabangId, jumlah: { gt: 0 } } },
      },
      select: { id: true },
    });
    const where = { produkId_cabangId: { produkId: produk.id, cabangId } };
    const sebelum = await db.stokCabang.findUniqueOrThrow({ where });
    const batch = await db.batchStok.findFirstOrThrow({
      where: { produkId: produk.id, cabangId, sisa: { gt: 0 } },
      orderBy: [{ tanggalMasuk: "asc" }, { id: "asc" }],
      select: { hargaJual: true },
    });
    let nomor = "";
    const batal = new Error("rollback kasir uji");
    try {
      await db.$transaction(async (tx) => {
        const { hasil } = await simpanTransaksiTx(tx, { uid: admin.id, peran: "admin", cabangId }, cabangId, {
          metodeBayar: "tunai",
          perkiraanTotal: batch.hargaJual.toString(),
          idempotencyKey: randomUUID(),
          baris: [{ produkId: produk.id, jumlah: 1 }],
        });
        nomor = hasil.nomor;
        const stok = await tx.stokCabang.findUniqueOrThrow({ where });
        const detail = await tx.detailTransaksi.findMany({ where: { transaksiId: hasil.id } });
        assert.equal(stok.jumlah, sebelum.jumlah - 1);
        assert.equal(detail.reduce((n, d) => n + d.jumlah, 0), 1);
        assert.equal(detail.reduce((n, d) => n + Number(d.subtotal), 0), Number(hasil.total));
        throw batal;
      }, { timeout: 15_000 });
      assert.fail("transaksi uji seharusnya dibatalkan");
    } catch (e) {
      assert.equal(e, batal);
    }
    assert.equal((await db.stokCabang.findUniqueOrThrow({ where })).jumlah, sebelum.jumlah);
    assert.equal(await db.transaksi.count({ where: { nomor } }), 0);

    await assert.rejects(
      db.$transaction((tx) => simpanTransaksiTx(tx, { uid: admin.id, peran: "admin", cabangId }, cabangId, {
        metodeBayar: "tunai",
        perkiraanTotal: "1",
        idempotencyKey: randomUUID(),
        baris: [{ produkId: produk.id, jumlah: 1 }],
      })),
      (e) => e instanceof GalatApi && e.status === 409 && Boolean(e.detail?.perkiraanTotal),
    );
    assert.equal((await db.stokCabang.findUniqueOrThrow({ where })).jumlah, sebelum.jumlah);
  });
});
