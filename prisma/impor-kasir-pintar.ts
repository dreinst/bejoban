// Impor produk dari ekspor Kasir Pintar (data-asli/produk_kasir_pintar.json) sebagai data contoh.
// File data TIDAK di-commit (ada di .gitignore). Skrip ini aman dijalankan ulang: produk dengan kode yang sudah
// ada dilewati, dan stok awal per cabang hanya dibuat sekali.
//
//   npx tsx prisma/impor-kasir-pintar.ts [lokasi-file.json]
//
// Stok awal dicatat sebagai satu dokumen barang masuk per cabang (pemasok "Stok awal (Kasir Pintar)") dan ditambah
// lewat tambahStokBatch, jadi batch FIFO, buku stok, dan invarian stok tetap terjaga. Angka stok di file adalah
// angka demo, bukan stok fisik toko.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import Joi from "joi";
import { simpanProdukBaru } from "../src/features/produk/server/buat-produk-tx";
import { skemaProdukBaru } from "../src/features/produk/skema";
import { tambahStokBatch, type Pelaku, type Tx } from "../src/features/stok/mutasi";
import { PrismaClient } from "../src/generated/prisma/client";
import { opsiJoi } from "../src/lib/api";
import { ambilNomorBerikut } from "../src/lib/nomor";

const LOKASI_BAWAAN = "data-asli/produk_kasir_pintar.json";
const PEMASOK_STOK_AWAL = "Stok awal (Kasir Pintar)";
// Harga beli yang kosong di data diperkirakan dari harga acuan (keputusan Aira, 6 Des 2026).
const RASIO_HARGA_BELI_PERKIRAAN = 0.8;
// Satu transaksi per cabang berisi ratusan batch; batas bawaan Prisma (5 detik) terlalu pendek.
const BATAS_WAKTU_TRANSAKSI_MS = 5 * 60 * 1000;
const KODE_CABANG: Record<KunciStok, string> = { tokoUtama: "BTU", karanglo: "KRG" };

type KunciStok = "tokoUtama" | "karanglo";
type KategoriData = { nama: string; tipe: "barang" | "jasa" };
type ProdukData = {
  kode: string;
  nama: string;
  kategori: string;
  merek: string | null;
  ukuran: string | null;
  hargaAcuan: number;
  hargaBeli: number | null;
  stokDemo: Record<KunciStok, number> | null;
  batasMinimumDemo: number | null;
};
type FileData = { kategori: KategoriData[]; produk: ProdukData[] };
type Db = PrismaClient;

const skemaFile = Joi.object<FileData>({
  kategori: Joi.array()
    .items(
      Joi.object({
        nama: Joi.string().required(),
        tipe: Joi.string().valid("barang", "jasa").required(),
      }).unknown(),
    )
    .required(),
  produk: Joi.array()
    .items(
      Joi.object({
        kode: Joi.string().required(),
        nama: Joi.string().required(),
        kategori: Joi.string().required(),
        merek: Joi.string().allow(null, ""),
        ukuran: Joi.string().allow(null, ""),
        hargaAcuan: Joi.number().integer().required(),
        hargaBeli: Joi.number().integer().allow(null),
        stokDemo: Joi.object({
          tokoUtama: Joi.number().integer().min(0),
          karanglo: Joi.number().integer().min(0),
        }).allow(null),
        batasMinimumDemo: Joi.number().integer().min(0).allow(null),
      }).unknown(),
    )
    .required(),
}).unknown();

function bacaFile(lokasi: string): FileData {
  const { value, error } = skemaFile.validate(JSON.parse(readFileSync(lokasi, "utf8")), opsiJoi);
  if (error) throw new Error(`Format file tidak sesuai: ${error.message}`);
  return value;
}

function teksAtauNull(nilai: string | null): string | null {
  if (nilai === null || nilai.trim() === "") return null;
  return nilai.trim();
}

// ---------------------------------------------------------------------------
// Kategori dan produk
// ---------------------------------------------------------------------------

/** Peta nama kategori (huruf kecil) ke id dan tipe. Kategori yang belum ada dibuat. */
async function pastikanKategori(db: Db, daftar: KategoriData[]): Promise<Map<string, KategoriData & { id: number }>> {
  const peta = new Map<string, KategoriData & { id: number }>();
  for (const k of daftar) {
    // Kolasi nama tidak peka huruf besar, jadi "Ban" dari seed dipakai ulang.
    const ada = await db.kategori.findFirst({ where: { nama: k.nama }, select: { id: true, nama: true, tipe: true } });
    const kategori =
      ada ??
      (await db.kategori.create({
        data: { nama: k.nama, tipe: k.tipe, pakaiStok: k.tipe === "barang" },
        select: { id: true, nama: true, tipe: true },
      }));
    peta.set(k.nama.toLowerCase(), kategori);
  }
  return peta;
}

async function imporSatuProduk(
  db: Db,
  uid: number,
  p: ProdukData,
  kategori: Map<string, KategoriData & { id: number }>,
): Promise<"dibuat" | "dilewati" | string> {
  const k = kategori.get(p.kategori.toLowerCase());
  if (!k) return `kategori "${p.kategori}" tidak ada`;
  const masukan = {
    kode: p.kode,
    nama: p.nama,
    kategoriId: k.id,
    hargaAcuan: p.hargaAcuan,
    batasMinimum: p.batasMinimumDemo ?? 0,
  };
  const { value, error } = skemaProdukBaru.validate(masukan, opsiJoi);
  if (error) return error.message;
  const ada = await db.produk.findUnique({ where: { kode: value.kode }, select: { nama: true } });
  // Kode sama tetapi nama beda: produk lain (misalnya dibuat lewat form) sudah memakai kode itu.
  if (ada && ada.nama !== value.nama) return `kode sudah dipakai produk lain ("${ada.nama}"), tidak diimpor`;
  if (ada) return "dilewati";

  await db.$transaction((tx) =>
    simpanProdukBaru(tx, uid, {
      ...value,
      tipeKategori: k.tipe,
      merek: teksAtauNull(p.merek),
      ukuran: teksAtauNull(p.ukuran),
      barcode: null,
    }),
  );
  return "dibuat";
}

async function imporProduk(db: Db, uid: number, data: FileData): Promise<void> {
  const kategori = await pastikanKategori(db, data.kategori);
  const hitung = { dibuat: 0, dilewati: 0 };
  const gagal: string[] = [];
  for (const p of data.produk) {
    const hasil = await imporSatuProduk(db, uid, p, kategori);
    if (hasil === "dibuat" || hasil === "dilewati") hitung[hasil]++;
    else gagal.push(`${p.kode}: ${hasil}`);
  }
  console.log(`Produk: ${hitung.dibuat} dibuat, ${hitung.dilewati} sudah ada, ${gagal.length} gagal.`);
  for (const g of gagal) console.log(`  - ${g}`);
}

// ---------------------------------------------------------------------------
// Stok awal per cabang
// ---------------------------------------------------------------------------

type BarisStok = { produkId: number; kode: string; jumlah: number; hargaBeli: number; hargaJual: number; perkiraan: boolean };

async function barisStokCabang(db: Db, data: FileData, kunci: KunciStok): Promise<BarisStok[]> {
  const berstok = data.produk.filter((p) => (p.stokDemo?.[kunci] ?? 0) > 0);
  const produk = await db.produk.findMany({
    where: { kode: { in: berstok.map((p) => p.kode) }, kategori: { pakaiStok: true } },
    select: { id: true, kode: true, nama: true, hargaAcuan: true },
  });
  const perKode = new Map(produk.map((p) => [p.kode, p]));
  const hasil: BarisStok[] = [];
  for (const p of berstok) {
    const ada = perKode.get(p.kode);
    // Stok hanya untuk produk hasil impor ini, bukan produk lain yang kebetulan berkode sama.
    if (!ada || ada.nama !== p.nama) continue;
    const hargaJual = Number(ada.hargaAcuan ?? p.hargaAcuan);
    const hargaBeli = p.hargaBeli ?? Math.round(hargaJual * RASIO_HARGA_BELI_PERKIRAAN);
    const jumlah = p.stokDemo?.[kunci] ?? 0;
    hasil.push({ produkId: ada.id, kode: p.kode, jumlah, hargaBeli, hargaJual, perkiraan: p.hargaBeli === null });
  }
  return hasil;
}

type DokumenStokAwal = { id: number; nomorPenerimaan: string; produkTercatat: Set<number> };

async function cariDokumenStokAwal(db: Db, kodeCabang: string): Promise<DokumenStokAwal | null> {
  const dokumen = await db.barangMasuk.findFirst({
    where: { pemasok: PEMASOK_STOK_AWAL, nomorPenerimaan: { startsWith: `BM-${kodeCabang}-` } },
    select: { id: true, nomorPenerimaan: true, detail: { select: { produkId: true } } },
  });
  if (!dokumen) return null;
  return { ...dokumen, produkTercatat: new Set(dokumen.detail.map((d) => d.produkId)) };
}

type KonteksStok = { pelaku: Pelaku; cabangId: number; satuanPcsId: number; waktu: Date; nomor: string };

/** Satu baris detail barang masuk lalu batch dan buku stok lewat mesin stok Andrew. */
async function catatBarisStok(tx: Tx, k: KonteksStok, barangMasukId: number, b: BarisStok): Promise<void> {
  const detail = await tx.detailBarangMasuk.create({
    data: {
      barangMasukId,
      produkId: b.produkId,
      cabangId: k.cabangId,
      jumlah: b.jumlah,
      hargaBeli: b.hargaBeli,
      hargaJual: b.hargaJual,
      satuanId: k.satuanPcsId,
      jumlahSatuan: b.jumlah,
      isiSatuan: 1,
      hargaBeliSatuan: b.hargaBeli,
    },
  });
  await tambahStokBatch(tx, k.pelaku, {
    detailBarangMasukId: detail.id,
    produkId: b.produkId,
    cabangId: k.cabangId,
    jumlah: b.jumlah,
    hargaBeli: b.hargaBeli,
    hargaJual: b.hargaJual,
    tanggalMasuk: k.waktu,
    refId: k.nomor,
  });
}

/** Dokumen stok awal yang sudah ada dipakai ulang; kalau belum ada, dibuat dengan nomor BM berikutnya. */
async function siapkanDokumen(
  tx: Tx,
  k: Omit<KonteksStok, "nomor">,
  ada: DokumenStokAwal | null,
): Promise<{ id: number; nomor: string }> {
  if (ada) return { id: ada.id, nomor: ada.nomorPenerimaan };
  const nomor = await ambilNomorBerikut(tx, "BM", k.cabangId, k.waktu);
  const bm = await tx.barangMasuk.create({
    data: {
      nomorPenerimaan: nomor,
      pemasok: PEMASOK_STOK_AWAL,
      jenisPemasok: "distributor",
      penggunaId: k.pelaku.uid,
      tanggalTerima: k.waktu,
    },
  });
  return { id: bm.id, nomor };
}

async function tulisDokumenStokAwal(
  tx: Tx,
  k: Omit<KonteksStok, "nomor">,
  ada: DokumenStokAwal | null,
  baris: BarisStok[],
): Promise<string> {
  const { id, nomor } = await siapkanDokumen(tx, k, ada);
  for (const b of baris) await catatBarisStok(tx, { ...k, nomor }, id, b);
  const hargaBeliPerkiraan = baris.filter((b) => b.perkiraan).map((b) => b.kode);
  await tx.logAktivitas.create({
    data: {
      penggunaId: k.pelaku.uid,
      aksi: "stok_awal_diimpor",
      entitas: "barang_masuk",
      detail: { nomor, baris: baris.length, hargaBeliPerkiraan },
    },
  });
  return nomor;
}

async function isiStokAwalCabang(db: Db, pelaku: Pelaku, data: FileData, kunci: KunciStok): Promise<void> {
  const cabang = await db.cabang.findUniqueOrThrow({ where: { kode: KODE_CABANG[kunci] }, select: { id: true, kode: true } });
  const ada = await cariDokumenStokAwal(db, cabang.kode);
  // Hanya produk yang belum tercatat di dokumen stok awal, supaya stok tidak bertambah dua kali saat diulang.
  const baris = (await barisStokCabang(db, data, kunci)).filter((b) => !ada?.produkTercatat.has(b.produkId));
  if (baris.length === 0) {
    console.log(`Stok awal ${cabang.kode}: sudah lengkap, dilewati.`);
    return;
  }
  const pcs = await db.satuan.findUniqueOrThrow({ where: { nama: "pcs" }, select: { id: true } });
  const konteks = { pelaku, cabangId: cabang.id, satuanPcsId: pcs.id, waktu: new Date() };
  const nomor = await db.$transaction((tx) => tulisDokumenStokAwal(tx, konteks, ada, baris), {
    timeout: BATAS_WAKTU_TRANSAKSI_MS,
  });

  const total = baris.reduce((jumlah, b) => jumlah + b.jumlah, 0);
  const perkiraan = baris.filter((b) => b.perkiraan).length;
  console.log(`Stok awal ${cabang.kode}: ${nomor}, ${baris.length} produk, ${total} pcs, ${perkiraan} harga beli perkiraan.`);
}

async function utama(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi.");
  const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });
  try {
    const data = bacaFile(process.argv[2] ?? LOKASI_BAWAAN);
    const owner = await db.pengguna.findFirstOrThrow({ where: { peran: "owner", aktif: true }, select: { id: true } });
    const pelaku: Pelaku = { uid: owner.id, peran: "owner", cabangId: null };
    await imporProduk(db, owner.id, data);
    await isiStokAwalCabang(db, pelaku, data, "tokoUtama");
    await isiStokAwalCabang(db, pelaku, data, "karanglo");
  } finally {
    await db.$disconnect();
  }
}

utama().catch((galat: unknown) => {
  console.error(galat);
  process.exitCode = 1;
});
