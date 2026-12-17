// Tes pembacaan peringatan terhadap MySQL sungguhan: urutan stok terkecil, saringan tingkat, dan ringkasan.
// Hanya jalan kalau DATABASE_URL_UJI diisi (database yang sudah di-migrate dan di-seed, JANGAN produksi).
// Tes membuat cabang uji sendiri berisi dua produk dengan peringatan aktif, lalu menghapusnya lagi. Cabang
// terpisah perlu karena tes lain yang berjalan paralel ikut membuka dan menutup peringatan di cabang seed.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { bacaDaftarPeringatan, bacaRingkasanPeringatan } from "../src/features/peringatan/server/baca";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const BATAS_UJI = 5;
const STOK_MENIPIS = 2;
const SATU_HALAMAN = { per: 50, lewati: 0 };

describe("pembacaan peringatan di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let cabangId = 0;
  const awalanKode = `UJI-PB-${Date.now()}`;
  const produkId: number[] = [];
  const stokCabangId: number[] = [];
  const owner = { peran: "owner" as const, cabangId: null };
  // Kode cabang paling panjang 5 karakter dan harus unik.
  const kodeCabang = `U${Date.now().toString(36).slice(-4)}`.toUpperCase();

  async function buatProdukBerperingatan(akhiran: string, jumlah: number): Promise<void> {
    const kategori = await db.kategori.findFirstOrThrow({ where: { pakaiStok: true } });
    const produk = await db.produk.create({
      data: { kode: `${awalanKode}-${akhiran}`, nama: `Produk uji ${akhiran}`, kategoriId: kategori.id, aktif: false },
    });
    const stok = await db.stokCabang.create({
      data: { produkId: produk.id, cabangId, jumlah, batasMinimum: BATAS_UJI },
    });
    await db.peringatanStok.create({ data: { stokCabangId: stok.id, jumlahSaatItu: jumlah } });
    produkId.push(produk.id);
    stokCabangId.push(stok.id);
  }

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    const cabang = await db.cabang.create({ data: { kode: kodeCabang, nama: `Uji ${kodeCabang}`, alamat: "Fixture otomatis" } });
    cabangId = cabang.id;
    // Yang menipis dibuat lebih dulu supaya urutan tidak kebetulan benar karena waktu dibuat.
    await buatProdukBerperingatan("MENIPIS", STOK_MENIPIS);
    await buatProdukBerperingatan("HABIS", 0);
  });

  after(async () => {
    if (!db) return;
    await db.peringatanStok.deleteMany({ where: { stokCabangId: { in: stokCabangId } } });
    await db.stokCabang.deleteMany({ where: { id: { in: stokCabangId } } });
    await db.produk.deleteMany({ where: { id: { in: produkId } } });
    await db.cabang.deleteMany({ where: { id: cabangId } });
    await db.$disconnect();
  });

  const kodeDaftar = async (tingkat?: "habis" | "menipis", status?: "aktif" | "ditutup") => {
    const hasil = await bacaDaftarPeringatan(db, owner, { q: awalanKode, tingkat, status }, SATU_HALAMAN);
    return hasil.data.map((p) => p.produk.kode);
  };

  it("peringatan aktif diurutkan dari stok terkecil (habis lebih dulu)", async () => {
    assert.deepEqual(await kodeDaftar(), [`${awalanKode}-HABIS`, `${awalanKode}-MENIPIS`]);
  });

  it("tingkat=habis hanya stok 0, tingkat=menipis hanya stok di atas 0", async () => {
    assert.deepEqual(await kodeDaftar("habis"), [`${awalanKode}-HABIS`]);
    assert.deepEqual(await kodeDaftar("menipis"), [`${awalanKode}-MENIPIS`]);
  });

  it("tingkat diabaikan di riwayat, jadi tidak mengubah hasil status ditutup", async () => {
    assert.deepEqual(await kodeDaftar("habis", "ditutup"), await kodeDaftar(undefined, "ditutup"));
  });

  it("ringkasan cabang menghitung 2 peringatan aktif dan 1 habis", async () => {
    const adminCabangUji = { peran: "admin" as const, cabangId };
    const ringkasan = await bacaRingkasanPeringatan(db, adminCabangUji);
    assert.deepEqual(ringkasan, {
      totalAktif: 2,
      totalHabis: 1,
      perCabang: [{ cabangId, nama: `Uji ${kodeCabang}`, jumlah: 2, habis: 1 }],
    });
  });
});
