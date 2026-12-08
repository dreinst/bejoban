/**
 * Skema Joi area stok opname (docs/prd/05-stok-opname.md bagian "Skema Joi").
 * Dipakai route handler lewat `validasi` dan form klien lewat `joiResolver(skema, opsiJoi)`.
 *
 * Beda dari PRD: `skemaOpnameBaru` tanpa `catatan`, karena tabel stok_opname tidak punya kolom catatan admin
 * (disetujui Aira, 7 Des 2026). Cabang selalu dari sesi admin.
 */
import Joi from "joi";
import type { FilterOpname, InputKembalikan, InputMuatProduk, InputSimpanItem } from "./tipe";

export const BARIS_TERBANYAK = 1000;
export const STOK_FISIK_TERBESAR = 1_000_000;
export const PANJANG_KETERANGAN = 200;
export const PANJANG_CATATAN_MIN = 5;
export const PANJANG_CATATAN_MAKS = 500;
const PER_TERBESAR = 100;

const idPositif = (label: string) => Joi.number().integer().greater(0).label(label);

export const skemaOpnameBaru = Joi.object({});

const skemaItem = Joi.object({
  produkId: idPositif("Produk").required(),
  stokFisik: Joi.number()
    .integer()
    .min(0)
    .max(STOK_FISIK_TERBESAR)
    .required()
    .label("Stok fisik")
    .messages({ "number.base": "Stok fisik wajib diisi" }),
  alasanSelisih: Joi.string().valid("rusak", "hilang", "salah_catat").allow(null).label("Alasan selisih"),
  keteranganSelisih: Joi.string().trim().max(PANJANG_KETERANGAN).allow("", null).label("Keterangan"),
});

export const skemaSimpanItem = Joi.object<InputSimpanItem>({
  baris: Joi.array()
    .items(skemaItem)
    .min(1)
    .max(BARIS_TERBANYAK)
    .unique("produkId")
    .required()
    .label("Daftar produk")
    .messages({ "array.unique": "Produk yang sama hanya boleh muncul sekali" }),
});

/** PRD hanya menyebut semua atau per kategori; `produkId` ditambahkan untuk "tambah satu per satu" (aturan admin 3). */
export const skemaMuatProduk = Joi.object<InputMuatProduk>({
  semua: Joi.boolean().valid(true).label("Semua produk"),
  kategoriId: idPositif("Kategori"),
  produkId: idPositif("Produk"),
})
  .xor("semua", "kategoriId", "produkId")
  .messages({
    "object.missing": "Pilih semua produk, satu kategori, atau satu produk",
    "object.xor": "Pilih salah satu: semua produk, satu kategori, atau satu produk",
  });

export const skemaKembalikan = Joi.object<InputKembalikan>({
  catatan: Joi.string().trim().min(PANJANG_CATATAN_MIN).max(PANJANG_CATATAN_MAKS).required().label("Catatan"),
});

export const skemaFilterOpname = Joi.object<FilterOpname>({
  status: Joi.string().valid("DRAFT", "SUBMITTED", "FINALIZED").label("Status"),
  cabangId: idPositif("Cabang"),
  halaman: Joi.number().integer().min(1).label("Halaman"),
  per: Joi.number().integer().min(1).max(PER_TERBESAR).label("Per halaman"),
});
