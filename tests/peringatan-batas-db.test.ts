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

describe("simpanBatasTx di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let produkId = 0;
  let produkJasaId = 0;
  let kategoriJasaId = 0;
  let cabangMenipis = 0;
  let cabangAman = 0;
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
  });

  after(async () => {
    if (!db) return;
    await db.peringatanStok.deleteMany({ where: { stokCabang: { produkId } } });
    await db.stokCabang.deleteMany({ where: { produkId } });
    await db.produk.deleteMany({ where: { id: { in: [produkId, produkJasaId] } } });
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
});
