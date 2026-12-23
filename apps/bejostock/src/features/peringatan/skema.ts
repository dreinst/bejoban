/**
 * Skema Joi area peringatan stok. Dipakai route handler lewat `validasi` dan halaman batas di klien.
 */
import Joi from "joi";
import type { FilterPeringatan, InputBatas } from "./tipe";

export const BATAS_TERBESAR = 9999;
const BARIS_BATAS_TERBANYAK = 500;
const PANJANG_CARI = 60;
const PER_TERBESAR = 100;

const idPositif = (label: string) => Joi.number().integer().greater(0).label(label);

export const skemaBarisBatas = Joi.object<InputBatas>({
  produkId: idPositif("Produk").required(),
  batas: Joi.number()
    .integer()
    .min(0)
    .max(BATAS_TERBESAR)
    .required()
    .label("Batas minimum")
    .messages({
      "number.base": "Batas minimum wajib berupa angka",
      "number.integer": "Batas minimum harus bilangan bulat",
      "number.min": "Batas minimum tidak boleh negatif",
      "number.max": `Batas minimum paling besar ${BATAS_TERBESAR}`,
    }),
});

export const skemaBatasMinimum = Joi.array<InputBatas[]>()
  .items(skemaBarisBatas)
  .min(1)
  .max(BARIS_BATAS_TERBANYAK)
  .unique("produkId")
  .required()
  .label("Daftar batas")
  .messages({
    "array.min": "Tidak ada batas yang diubah",
    "array.unique": "Produk yang sama hanya boleh muncul sekali",
  });

export const skemaFilterPeringatan = Joi.object<FilterPeringatan>({
  status: Joi.string().valid("aktif", "ditutup").default("aktif").label("Status"),
  tingkat: Joi.string().valid("habis", "menipis").label("Tingkat"),
  cabangId: idPositif("Cabang"),
  kategoriId: idPositif("Kategori"),
  q: Joi.string().trim().max(PANJANG_CARI).allow("").label("Pencarian"),
  halaman: Joi.number().integer().min(1).label("Halaman"),
  per: Joi.number().integer().min(1).max(PER_TERBESAR).label("Per halaman"),
});

/**
 * Pesan galat untuk isian batas di form (teks dari <input>), atau null bila sah.
 * Aturannya sama dengan skemaBarisBatas di server, tetapi tanpa Joi supaya cepat dihitung untuk ratusan baris.
 */
export function galatIsianBatas(teks: string): string | null {
  if (teks.trim() === "") return "Wajib diisi, isi 0 untuk mematikan peringatan";
  const angka = Number(teks);
  if (!Number.isInteger(angka)) return "Harus bilangan bulat";
  if (angka < 0 || angka > BATAS_TERBESAR) return `Isi angka 0 sampai ${BATAS_TERBESAR}`;
  return null;
}
