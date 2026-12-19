/**
 * Skema Joi area produk. Dipakai route handler (lewat `validasi`) dan form klien (lewat `joiResolver(skema, opsiJoi)`).
 */
import Joi from "joi";
import type {
  BarisSatuanProduk,
  FilterProduk,
  InputKategoriBaru,
  InputKategoriUbah,
  InputProdukBaru,
  InputProdukUbah,
  InputSatuanMaster,
  InputSatuanMasterUbah,
} from "./tipe";

const PANJANG_NAMA_KATEGORI = 40;
const PANJANG_NAMA_PRODUK = 120;
const PANJANG_MEREK = 60;
const PANJANG_UKURAN = 40;
const PANJANG_BARCODE = 40;
const PANJANG_NAMA_SATUAN = 20;
const PANJANG_CARI = 60;
const BATAS_MINIMUM_TERBESAR = 9999;
const BARIS_SATUAN_TERBANYAK = 5;
const PER_TERBESAR = 100;

const POLA_KODE_PRODUK = /^[A-Z0-9-]{2,30}$/;
const PESAN_MINIMAL_SATU = { "object.min": "Kirim minimal satu perubahan" };
// Kategori yang dibiarkan kosong bernilai undefined (any.required), yang terisi teks bukan angka kena number.base.
const PESAN_KATEGORI = { "number.base": "Kategori wajib dipilih", "any.required": "Kategori wajib dipilih" };
const PESAN_HARGA_ACUAN = "Harga acuan harus angka bulat lebih dari 0";

const tipeKategori = Joi.string().valid("barang", "jasa").label("Tipe");
const namaKategori = Joi.string().trim().min(1).max(PANJANG_NAMA_KATEGORI).label("Nama kategori");
const idPositif = (label: string) => Joi.number().integer().greater(0).label(label);
const teksOpsional = (panjang: number, label: string) =>
  Joi.string().trim().max(panjang).allow(null, "").label(label);

const hargaAcuan = Joi.number().integer().greater(0).label("Harga acuan").messages({
  "number.base": PESAN_HARGA_ACUAN,
  "number.integer": PESAN_HARGA_ACUAN,
  "number.greater": PESAN_HARGA_ACUAN,
  "number.unsafe": PESAN_HARGA_ACUAN,
});

export const skemaKategoriBaru = Joi.object<InputKategoriBaru>({
  nama: namaKategori.required(),
  tipe: tipeKategori.required(),
});

// `tipe` boleh diubah selama kategori belum punya produk (aturan kategori 4).
export const skemaKategoriUbah = Joi.object<InputKategoriUbah>({
  nama: namaKategori,
  tipe: tipeKategori,
  aktif: Joi.boolean().label("Status"),
})
  .min(1)
  .messages(PESAN_MINIMAL_SATU);

export const skemaProdukBaru = Joi.object<InputProdukBaru>({
  kode: Joi.string()
    .trim()
    .uppercase()
    .pattern(POLA_KODE_PRODUK)
    .required()
    .label("Kode")
    .messages({ "string.pattern.base": "Kode 2–30 karakter: huruf, angka, atau tanda -" }),
  nama: Joi.string().trim().min(1).max(PANJANG_NAMA_PRODUK).required().label("Nama produk"),
  kategoriId: idPositif("Kategori").required().messages(PESAN_KATEGORI),
  merek: teksOpsional(PANJANG_MEREK, "Merek"),
  ukuran: teksOpsional(PANJANG_UKURAN, "Ukuran"),
  barcode: teksOpsional(PANJANG_BARCODE, "Barcode"),
  hargaAcuan: hargaAcuan.required(),
  batasMinimum: Joi.number().integer().min(0).max(BATAS_MINIMUM_TERBESAR).default(0).label("Batas minimum"),
});

export const skemaProdukUbah = Joi.object<InputProdukUbah>({
  nama: Joi.string().trim().min(1).max(PANJANG_NAMA_PRODUK).label("Nama produk"),
  kategoriId: idPositif("Kategori").messages(PESAN_KATEGORI),
  merek: teksOpsional(PANJANG_MEREK, "Merek"),
  ukuran: teksOpsional(PANJANG_UKURAN, "Ukuran"),
  barcode: teksOpsional(PANJANG_BARCODE, "Barcode"),
  hargaAcuan,
  aktif: Joi.boolean().label("Status"),
})
  .min(1)
  .messages(PESAN_MINIMAL_SATU);

export const skemaSatuanProduk = Joi.array<BarisSatuanProduk[]>()
  .items(
    Joi.object<BarisSatuanProduk>({
      satuanId: idPositif("Satuan").required(),
      isi: Joi.number().integer().min(1).required().label("Isi"),
      aktif: Joi.boolean().required().label("Status"),
    }),
  )
  .min(1)
  .max(BARIS_SATUAN_TERBANYAK)
  .required()
  .label("Daftar satuan");

export const skemaSatuanMaster = Joi.object<InputSatuanMaster>({
  nama: Joi.string().trim().lowercase().min(1).max(PANJANG_NAMA_SATUAN).required().label("Nama satuan"),
  isiTetap: Joi.number().integer().min(1).allow(null).label("Isi tetap"),
});

export const skemaSatuanMasterUbah = Joi.object<InputSatuanMasterUbah>({
  aktif: Joi.boolean().required().label("Status"),
});

export const skemaFilterProduk = Joi.object<FilterProduk>({
  q: Joi.string().trim().max(PANJANG_CARI).allow("").label("Kata kunci"),
  kategoriId: idPositif("Kategori"),
  aktif: Joi.string().valid("true", "false").label("Status"),
  menipis: Joi.string().valid("true").label("Menipis"),
  halaman: Joi.number().integer().min(1).label("Halaman"),
  per: Joi.number().integer().min(1).max(PER_TERBESAR).label("Per halaman"),
});

export const skemaIdKategori = Joi.object<{ kategoriId: number }>({
  kategoriId: idPositif("Kategori").required(),
});

/** Bentuk form tab Satuan (useFieldArray butuh objek, bukan array di akar). */
export const skemaFormSatuanProduk = Joi.object<{ satuan: BarisSatuanProduk[] }>({ satuan: skemaSatuanProduk });
