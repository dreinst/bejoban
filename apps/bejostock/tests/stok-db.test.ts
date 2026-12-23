// Tes mesin stok terhadap MySQL sungguhan. Hanya jalan kalau DATABASE_URL_UJI diisi (database yang sudah di-migrate
// dan di-seed, JANGAN database produksi). Tes membuat produk uji sendiri lalu menghapusnya lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { GalatStok } from "../src/features/stok/fifo";
import { GalatAksesCabang, kurangiStokFifo, tambahStokBatch, type Pelaku } from "../src/features/stok/mutasi";

const url = process.env.DATABASE_URL_UJI;

describe("mesin stok di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let produkId = 0;
  let batu = 0;
  let karanglo = 0;
  let bmId = 0;
  let pcsId = 0;
  const kode = `UJI-${Date.now()}`;
  let adminBatu: Pelaku;
  let adminKaranglo: Pelaku;

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
    const cabang = await db.cabang.findMany({ orderBy: { id: "asc" }, take: 2 });
    assert.equal(cabang.length, 2, "butuh dua cabang dari seed");
    [batu, karanglo] = cabang.map((c) => c.id);
    adminBatu = { uid: 0, peran: "admin", cabangId: batu };
    adminKaranglo = { uid: 0, peran: "admin", cabangId: karanglo };
    const kategori = await db.kategori.findFirstOrThrow({ where: { pakaiStok: true } });
    const pengguna = await db.pengguna.findFirstOrThrow();
    const produk = await db.produk.create({ data: { kode, nama: `Produk uji ${kode}`, kategoriId: kategori.id, aktif: false } });
    produkId = produk.id;
    const bm = await db.barangMasuk.create({
      data: { nomorPenerimaan: kode, pemasok: "Uji", jenisPemasok: "distributor", penggunaId: pengguna.id, tanggalTerima: new Date() },
    });
    bmId = bm.id;
    pcsId = (await db.satuan.findUniqueOrThrow({ where: { nama: "pcs" } })).id;
    // Dua batch di Batu: lama 2 pcs @100.000, baru 5 pcs @120.000.
    for (const [jumlah, harga, tanggal] of [
      [2, 100000, "2026-10-01T03:00:00Z"],
      [5, 120000, "2026-11-02T03:00:00Z"],
    ] as const) {
      const detail = await db.detailBarangMasuk.create({
        data: {
          barangMasukId: bmId,
          produkId,
          cabangId: batu,
          jumlah,
          hargaBeli: harga - 10000,
          hargaJual: harga,
          satuanId: pcsId,
          jumlahSatuan: jumlah,
          isiSatuan: 1,
          hargaBeliSatuan: harga - 10000,
        },
      });
      await db.$transaction((tx) =>
        tambahStokBatch(tx, adminBatu, {
          detailBarangMasukId: detail.id,
          produkId,
          cabangId: batu,
          jumlah,
          hargaBeli: harga - 10000,
          hargaJual: harga,
          tanggalMasuk: new Date(tanggal),
          refId: kode,
        }),
      );
    }
  });

  after(async () => {
    if (!db) return;
    await db.bukuStok.deleteMany({ where: { produkId } });
    await db.batchStok.deleteMany({ where: { produkId } });
    await db.detailBarangMasuk.deleteMany({ where: { produkId } });
    await db.barangMasuk.deleteMany({ where: { id: bmId } });
    await db.stokCabang.deleteMany({ where: { produkId } });
    await db.produk.deleteMany({ where: { id: produkId } });
    await db.$disconnect();
  });

  const stok = async () => (await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId, cabangId: batu } } })).jumlah;
  const sisaBatch = async () => (await db.batchStok.findMany({ where: { produkId }, orderBy: { tanggalMasuk: "asc" } })).map((b) => b.sisa);

  it("admin Karanglo tidak bisa mengurangi stok Toko Utama", async () => {
    await assert.rejects(
      db.$transaction((tx) => kurangiStokFifo(tx, adminKaranglo, { produkId, cabangId: batu, jumlah: 1, tipe: "jual", refId: "X" })),
      GalatAksesCabang,
    );
    assert.equal(await stok(), 7);
  });

  it("admin Karanglo tidak bisa menambah batch di Toko Utama", async () => {
    const detail = await db.detailBarangMasuk.create({
      data: {
        barangMasukId: bmId,
        produkId,
        cabangId: batu,
        jumlah: 1,
        hargaBeli: 1,
        hargaJual: 1,
        satuanId: pcsId,
        jumlahSatuan: 1,
        isiSatuan: 1,
        hargaBeliSatuan: 1,
      },
    });
    await assert.rejects(
      db.$transaction((tx) =>
        tambahStokBatch(tx, adminKaranglo, {
          detailBarangMasukId: detail.id,
          produkId,
          cabangId: batu,
          jumlah: 1,
          hargaBeli: 1,
          hargaJual: 1,
          tanggalMasuk: new Date(),
          refId: "X",
        }),
      ),
      GalatAksesCabang,
    );
    assert.equal(await stok(), 7);
  });

  it("penjualan 3 pcs memecah batch lama (2) dan batch baru (1) dengan harga masing-masing", async () => {
    const potongan = await db.$transaction((tx) =>
      kurangiStokFifo(tx, adminBatu, { produkId, cabangId: batu, jumlah: 3, tipe: "jual", refId: `${kode}-J1` }),
    );
    assert.deepEqual(
      potongan.map((p) => [p.jumlah, p.harga]),
      [
        [2, 100000],
        [1, 120000],
      ],
    );
    assert.equal(await stok(), 4);
    assert.deepEqual(await sisaBatch(), [0, 4]);
    const buku = await db.bukuStok.findMany({ where: { produkId, refId: `${kode}-J1` }, orderBy: { id: "asc" } });
    assert.deepEqual(
      buku.map((b) => [b.perubahan, b.saldoAkhir]),
      [
        [-2, 5],
        [-1, 4],
      ],
    );
  });

  it("dua penjualan bersamaan yang melebihi stok: satu berhasil, satu ditolak, stok tidak minus", async () => {
    const jual = (ref: string) =>
      db.$transaction((tx) => kurangiStokFifo(tx, adminBatu, { produkId, cabangId: batu, jumlah: 3, tipe: "jual", refId: ref }));
    const hasil = await Promise.allSettled([jual(`${kode}-A`), jual(`${kode}-B`)]);
    assert.equal(hasil.filter((h) => h.status === "fulfilled").length, 1);
    const gagal = hasil.find((h) => h.status === "rejected") as PromiseRejectedResult;
    assert.ok(gagal.reason instanceof GalatStok, String(gagal.reason));
    assert.equal(await stok(), 1);
    assert.deepEqual(await sisaBatch(), [0, 1]);
  });
});
