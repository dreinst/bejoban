// Tes simpan massal batas minimum terhadap MySQL sungguhan. Hanya jalan kalau DATABASE_URL_UJI diisi (database
// yang sudah di-migrate dan di-seed, JANGAN database produksi). Data uji dibuat sendiri lalu dihapus lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanBatasTx } from "../src/features/peringatan/server/batas-tx";
import type { InputBatas } from "../src/features/peringatan/tipe";
import { GalatApi } from "../src/lib/api";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const ID_TIDAK_ADA = 999_999_999;
const JUMLAH_PRODUK_MASSAL = 10;
const JUMLAH_DIUBAH = 3;
const BATAS_AWAL_MASSAL = 2;

describe("simpanBatasTx di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let produkId = 0;
  let produkJasaId = 0;
  let kategoriJasaId = 0;
  let cabangMenipis = 0;
  let cabangAman = 0;
  const produkMassal: number[] = [];
  const kode = `UJI-BT-${Date.now()}`;

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    const cabang = await db.cabang.findMany({ orderBy: { id: "asc" }, take: 2 });
    assert.equal(cabang.length, 2, "seed harus punya dua cabang");
    cabangMenipis = cabang[0]?.id ?? 0;
    cabangAman = cabang[1]?.id ?? 0;

    const kategoriBarang = await db.kategori.findFirstOrThrow({ where: { tipe: "barang" } });
    const produk = await db.produk.create({
      data: { kode, nama: `Produk uji ${kode}`, kategoriId: kategoriBarang.id, aktif: false },
    });
    produkId = produk.id;
    await db.stokCabang.createMany({
      data: [
        { produkId, cabangId: cabangMenipis, jumlah: 3, batasMinimum: 2 },
        { produkId, cabangId: cabangAman, jumlah: 20, batasMinimum: 2 },
      ],
    });

    const kategoriJasa = await db.kategori.create({ data: { nama: `Jasa ${kode}`, tipe: "jasa", pakaiStok: false } });
    kategoriJasaId = kategoriJasa.id;
    const jasa = await db.produk.create({
      data: { kode: `${kode}-J`, nama: `Jasa uji ${kode}`, kategoriId: kategoriJasaId, aktif: false },
    });
    produkJasaId = jasa.id;

    // Stok 0 di bawah batas tanpa peringatan aktif: keadaan yang akan membuka peringatan bila sampai dievaluasi.
    // Stok 0 tanpa batch supaya invarian stok_cabang = total batch tetap terpenuhi.
    for (let i = 0; i < JUMLAH_PRODUK_MASSAL; i++) {
      const p = await db.produk.create({
        data: { kode: `${kode}-M${i}`, nama: `Produk massal ${i}`, kategoriId: kategoriBarang.id, aktif: false },
      });
      await db.stokCabang.create({ data: { produkId: p.id, cabangId: cabangMenipis, jumlah: 0, batasMinimum: BATAS_AWAL_MASSAL } });
      produkMassal.push(p.id);
    }
  });

  after(async () => {
    if (!db) return;
    const semuaProduk = [produkId, ...produkMassal];
    await db.peringatanStok.deleteMany({ where: { stokCabang: { produkId: { in: semuaProduk } } } });
    await db.stokCabang.deleteMany({ where: { produkId: { in: semuaProduk } } });
    await db.produk.deleteMany({ where: { id: { in: [...semuaProduk, produkJasaId] } } });
    await db.kategori.deleteMany({ where: { id: kategoriJasaId } });
    await db.$disconnect();
  });

  const simpan = (input: InputBatas[]) => db.$transaction((tx) => simpanBatasTx(tx, input));
  const batasSemuaCabang = async () =>
    (await db.stokCabang.findMany({ where: { produkId }, orderBy: { cabangId: "asc" } })).map((s) => s.batasMinimum);
  const jumlahAktif = () => db.peringatanStok.count({ where: { stokCabang: { produkId }, status: "aktif" } });

  async function galatDari(input: InputBatas[]): Promise<GalatApi> {
    try {
      await simpan(input);
    } catch (e) {
      if (e instanceof GalatApi) return e;
      throw e;
    }
    assert.fail("seharusnya ditolak");
  }

  it("stok 3, batas 2 → 5: batas di semua cabang berubah, peringatan hanya di cabang yang menipis", async () => {
    const { hasil, event } = await simpan([{ produkId, batas: 5 }]);
    assert.deepEqual(hasil, { jumlahDiubah: 1 });
    assert.deepEqual(await batasSemuaCabang(), [5, 5]);
    assert.equal(event.length, 1);
    assert.equal(event[0]?.nama, "peringatan:baru");
    assert.deepEqual(event[0]?.ruang, [`cabang:${cabangMenipis}`, "owner"]);
    assert.equal(await jumlahAktif(), 1);
  });

  it("batas yang sama dikirim ulang → tidak ada perubahan dan tidak ada event", async () => {
    const { hasil, event } = await simpan([{ produkId, batas: 5 }]);
    assert.deepEqual(hasil, { jumlahDiubah: 0 });
    assert.deepEqual(event, []);
    assert.equal(await jumlahAktif(), 1);
  });

  it("batas 0 → peringatan aktif ditutup", async () => {
    const { event } = await simpan([{ produkId, batas: 0 }]);
    assert.equal(event[0]?.nama, "peringatan:ditutup");
    assert.deepEqual(await batasSemuaCabang(), [0, 0]);
    assert.equal(await jumlahAktif(), 0);
  });

  it("produk jasa → 422 per baris dan tidak ada yang tersimpan", async () => {
    const galat = await galatDari([
      { produkId, batas: 4 },
      { produkId: produkJasaId, batas: 4 },
    ]);
    assert.equal(galat.status, 422);
    assert.deepEqual(galat.detail, { "1.produkId": "Produk jasa tidak memakai batas minimum" });
    assert.deepEqual(await batasSemuaCabang(), [0, 0]);
  });

  it("produk yang tidak ada → 422", async () => {
    const galat = await galatDari([{ produkId: ID_TIDAK_ADA, batas: 4 }]);
    assert.equal(galat.status, 422);
    assert.deepEqual(galat.detail, { "0.produkId": "Produk tidak ditemukan" });
  });

  it("simpan massal 10 baris, 3 berubah → hanya 3 yang ditulis dan dievaluasi", async () => {
    // Tiga pertama diubah ke 0 (tidak membuka peringatan); tujuh sisanya dikirim dengan batas yang sama.
    const input = produkMassal.map((id, i) => ({ produkId: id, batas: i < JUMLAH_DIUBAH ? 0 : BATAS_AWAL_MASSAL }));
    const { hasil, event } = await simpan(input);
    assert.deepEqual(hasil, { jumlahDiubah: JUMLAH_DIUBAH });
    assert.deepEqual(event, []);
    const stok = await db.stokCabang.findMany({ where: { produkId: { in: produkMassal } }, orderBy: { produkId: "asc" } });
    assert.deepEqual(
      stok.map((s) => s.batasMinimum),
      input.map((b) => b.batas),
    );
    // Baris yang tidak berubah tidak dievaluasi: kalau dievaluasi, stok 0 dengan batas 2 pasti membuka peringatan.
    const aktif = await db.peringatanStok.count({ where: { stokCabang: { produkId: { in: produkMassal } }, status: "aktif" } });
    assert.equal(aktif, 0);
  });
});
