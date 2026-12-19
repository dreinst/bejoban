// Tes pembacaan peringatan terhadap MySQL sungguhan: urutan stok terkecil, saringan tingkat, dan ringkasan.
// Hanya jalan kalau DATABASE_URL_UJI diisi (database yang sudah di-migrate dan di-seed, JANGAN produksi).
// Tes membuat cabang uji sendiri berisi dua produk dengan peringatan aktif, lalu menghapusnya lagi. Cabang
// terpisah perlu karena tes lain yang berjalan paralel ikut membuka dan menutup peringatan di cabang seed.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { subDays } from "date-fns";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { bacaDaftarPeringatan, bacaRingkasanPeringatan } from "../src/features/peringatan/server/baca";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const BATAS_UJI = 5;
const STOK_MENIPIS = 2;
const SATU_HALAMAN = { per: 50, lewati: 0 };
// Batas di cabang kedua sengaja berbeda supaya ketahuan bila yang terkirim batas cabang peringatan.
const BATAS_CABANG_LAIN = 3;
const HARI_RIWAYAT = 30;
const STOK_SAAT_PERINGATAN_DIBUAT = 4;

describe("pembacaan peringatan di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let cabangId = 0;
  let cabangLainId = 0;
  const awalanKode = `UJI-PB-${Date.now()}`;
  const produkId: number[] = [];
  const stokCabangId: number[] = [];
  const owner = { peran: "owner" as const, cabangId: null };
  // Kode cabang paling panjang 5 karakter dan harus unik.
  const kodeCabang = `U${Date.now().toString(36).slice(-4)}`.toUpperCase();
  const kodeCabangLain = `V${Date.now().toString(36).slice(-4)}`.toUpperCase();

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
    // Stok 0 tanpa batch, supaya invarian stok_cabang = total batch tetap terpenuhi.
    const cabangLain = await db.cabang.create({
      data: { kode: kodeCabangLain, nama: `Uji ${kodeCabangLain}`, alamat: "Fixture otomatis" },
    });
    cabangLainId = cabangLain.id;
    const stokLain = await db.stokCabang.create({
      data: { produkId: produkId[0], cabangId: cabangLainId, jumlah: 0, batasMinimum: BATAS_CABANG_LAIN },
    });
    stokCabangId.push(stokLain.id);
  });

  after(async () => {
    if (!db) return;
    await db.peringatanStok.deleteMany({ where: { stokCabangId: { in: stokCabangId } } });
    await db.stokCabang.deleteMany({ where: { id: { in: stokCabangId } } });
    await db.produk.deleteMany({ where: { id: { in: produkId } } });
    await db.cabang.deleteMany({ where: { id: { in: [cabangId, cabangLainId] } } });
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

  it("stok cabang lain membawa jumlah dan batas cabang itu sendiri", async () => {
    const hasil = await bacaDaftarPeringatan(db, owner, { q: `${awalanKode}-MENIPIS` }, SATU_HALAMAN);
    assert.deepEqual(hasil.data[0]?.stokCabangLain, [
      { cabangId: cabangLainId, nama: `Uji ${kodeCabangLain}`, jumlah: 0, batas: BATAS_CABANG_LAIN },
    ]);
  });

  it("jumlah mengikuti stok_cabang saat ini, bukan jumlahSaatItu", async () => {
    // Seolah stok sudah turun dari 4 ke 2 setelah peringatan dibuat.
    await db.peringatanStok.updateMany({
      where: { stokCabangId: stokCabangId[0], status: "aktif" },
      data: { jumlahSaatItu: STOK_SAAT_PERINGATAN_DIBUAT },
    });
    const hasil = await bacaDaftarPeringatan(db, owner, { q: `${awalanKode}-MENIPIS` }, SATU_HALAMAN);
    assert.equal(hasil.data[0]?.jumlah, STOK_MENIPIS);
  });

  it("riwayat hanya memuat peringatan yang ditutup dalam 30 hari terakhir", async () => {
    const stokHabis = stokCabangId[1];
    await db.peringatanStok.createMany({
      data: [
        { stokCabangId: stokHabis, jumlahSaatItu: 0, status: "ditutup", ditutup: subDays(new Date(), HARI_RIWAYAT - 1) },
        { stokCabangId: stokHabis, jumlahSaatItu: 0, status: "ditutup", ditutup: subDays(new Date(), HARI_RIWAYAT + 1) },
      ],
    });
    const hasil = await bacaDaftarPeringatan(db, owner, { q: awalanKode, status: "ditutup" }, SATU_HALAMAN);
    assert.equal(hasil.total, 1);
    const batasLama = subDays(new Date(), HARI_RIWAYAT).getTime();
    assert.ok(hasil.data.every((p) => p.ditutup !== null && new Date(p.ditutup).getTime() > batasLama));
  });
});
