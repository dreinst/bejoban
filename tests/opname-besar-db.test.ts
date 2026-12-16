/**
 * Finalisasi opname besar harus selesai di dalam batas waktu transaksi bawaan Prisma (5 detik). Sebelumnya stok sebelum
 * koreksi dicatat satu UPDATE per baris, sehingga opname sekitar 1000 produk gagal "expired transaction" dan tetap
 * SUBMITTED. Memakai cabang yang tidak dipakai tests/opname-db.test.ts supaya aturan satu opname terbuka per cabang
 * tidak bentrok saat berkas tes jalan bersamaan.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { finalisasiOpnameTx } from "../src/features/opname/server/finalisasi-tx";
import type { PelakuOpname } from "../src/features/opname/tipe";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const JUMLAH_PRODUK = 1500;
const STOK_AWAL = 5;
const MINUS = 40; // produk dengan selisih -1
const PLUS = 40; // produk dengan selisih +1

describe("finalisasi opname besar di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  const kode = `UJI-OPB-${Date.now()}`;
  let kategoriId = 0;
  let cabangId = 0;
  let owner: PelakuOpname;
  let opnameId = 0;
  let produkId: number[] = [];

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    const akunAdmin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin", cabangId: { not: null } } });
    const akunOwner = await db.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    owner = { uid: akunOwner.id, peran: "owner", cabangId: null };
    // Cabang selain cabang admin pertama, yang dipakai tests/opname-db.test.ts.
    cabangId = (await db.cabang.findFirstOrThrow({ where: { id: { not: akunAdmin.cabangId ?? 0 } } })).id;

    kategoriId = (await db.kategori.create({ data: { nama: kode, tipe: "barang" } })).id;
    await db.produk.createMany({
      data: Array.from({ length: JUMLAH_PRODUK }, (_, i) => ({
        kode: `${kode}-${i}`,
        nama: `Produk ${i} ${kode}`,
        kategoriId,
        hargaAcuan: 100_000,
      })),
    });
    produkId = (await db.produk.findMany({ where: { kategoriId }, select: { id: true }, orderBy: { id: "asc" } })).map(
      (p) => p.id,
    );
    await db.batchStok.createMany({
      data: produkId.map((id) => ({
        produkId: id,
        cabangId,
        hargaBeli: 80_000,
        hargaJual: 100_000,
        jumlahAwal: STOK_AWAL,
        sisa: STOK_AWAL,
        tanggalMasuk: new Date(Date.now() - 86_400_000),
      })),
    });
    await db.stokCabang.createMany({ data: produkId.map((id) => ({ produkId: id, cabangId, jumlah: STOK_AWAL })) });

    const opname = await db.stokOpname.create({
      data: { nomor: kode.slice(0, 30), cabangId, penginputId: akunAdmin.id, status: "SUBMITTED", submittedAt: new Date() },
    });
    opnameId = opname.id;
    await db.detailOpname.createMany({
      data: produkId.map((id, i) => {
        const selisih = i < MINUS ? -1 : i < MINUS + PLUS ? 1 : 0;
        return {
          opnameId,
          produkId: id,
          stokSistem: STOK_AWAL,
          stokFisik: STOK_AWAL + selisih,
          selisih,
          alasanSelisih: selisih === 0 ? null : selisih < 0 ? "hilang" : "salah_catat",
        };
      }),
    });
  });

  after(async () => {
    if (!db) return;
    const where = { produkId: { in: produkId } };
    await db.peringatanStok.deleteMany({ where: { stokCabang: where } });
    await db.bukuStok.deleteMany({ where });
    await db.batchStok.deleteMany({ where });
    await db.stokCabang.deleteMany({ where });
    await db.detailOpname.deleteMany({ where: { opnameId } });
    await db.stokOpname.deleteMany({ where: { id: opnameId } });
    await db.produk.deleteMany({ where: { kategoriId } });
    await db.kategori.deleteMany({ where: { id: kategoriId } });
    await db.logAktivitas.deleteMany({ where: { entitas: "stok_opname", detail: { path: "$.id", equals: opnameId } } });
    await db.$disconnect();
  });

  it(`${JUMLAH_PRODUK} produk (${MINUS + PLUS} berselisih) selesai dalam batas waktu bawaan transaksi`, async () => {
    const mulai = Date.now();
    // Sengaja memakai batas waktu bawaan $transaction (5 detik), bukan 60 detik dari aksi finalisasi.
    const { hasil } = await db.$transaction((tx) => finalisasiOpnameTx(tx, owner, opnameId));
    const lama = Date.now() - mulai;
    assert.equal(hasil.status, "FINALIZED");
    assert.ok(lama < 5_000, `finalisasi ${lama} ms`);

    const detail = await db.detailOpname.findMany({ where: { opnameId }, select: { stockBeforeAdjustment: true } });
    assert.equal(detail.length, JUMLAH_PRODUK);
    assert.ok(detail.every((d) => d.stockBeforeAdjustment === STOK_AWAL), "stok sebelum koreksi tercatat di semua baris");

    const stok = await db.stokCabang.findMany({ where: { cabangId, produkId: { in: produkId } }, orderBy: { produkId: "asc" } });
    const jumlahPer = new Map(stok.map((s) => [s.produkId, s.jumlah]));
    produkId.forEach((id, i) => {
      const harap = STOK_AWAL + (i < MINUS ? -1 : i < MINUS + PLUS ? 1 : 0);
      assert.equal(jumlahPer.get(id), harap, `stok produk ke-${i}`);
    });
    const sisaBatch = await db.batchStok.groupBy({ by: ["produkId"], where: { cabangId, produkId: { in: produkId } }, _sum: { sisa: true } });
    for (const b of sisaBatch) assert.equal(b._sum.sisa, jumlahPer.get(b.produkId), `sisa batch produk ${b.produkId}`);
  });
});
