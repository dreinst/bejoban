/**
 * Skema Joi area harga dan tinjauan (docs/prd/04-harga-dan-tinjauan.md bagian "Skema Joi").
 * Dipakai route handler lewat `validasi` dan form klien lewat `joiResolver(skema, opsiJoi)`.
 */
import Joi from "joi";
import type {
  FilterBatch,
  FilterPengajuan,
  FilterTinjauan,
  InputAjukanHarga,
  InputKeputusan,
  InputTandaiTinjauan,
} from "./tipe";

export const HARGA_TERBESAR = 999_999_999_999;
export const PANJANG_ALASAN_MIN = 5;
export const PANJANG_ALASAN_MAKS = 500;
export const PANJANG_CATATAN_MAKS = 500;
const PER_TERBESAR = 100;

const idPositif = (label: string) => Joi.number().integer().greater(0).label(label);
const catatan = Joi.string().trim().max(PANJANG_CATATAN_MAKS).allow("").label("Catatan");
const PANJANG_CARI = 60;
const halaman = Joi.number().integer().min(1).label("Halaman");
const per = Joi.number().integer().min(1).max(PER_TERBESAR).label("Per halaman");

const PESAN_HARGA = "Harga baru harus angka bulat lebih dari 0";

export const skemaAjukanHarga = Joi.object<InputAjukanHarga>({
  batchId: idPositif("Batch").required().messages({ "number.base": "Batch wajib dipilih" }),
  hargaBaru: Joi.number().integer().min(1).max(HARGA_TERBESAR).required().label("Harga baru").messages({
    "number.base": PESAN_HARGA,
    "number.integer": PESAN_HARGA,
    "number.min": PESAN_HARGA,
    "number.unsafe": "Harga baru terlalu besar",
  }),
  alasan: Joi.string().trim().min(PANJANG_ALASAN_MIN).max(PANJANG_ALASAN_MAKS).required().label("Alasan"),
});

export const skemaKeputusan = Joi.object<InputKeputusan>({ catatan });

export const skemaFilterPengajuan = Joi.object<FilterPengajuan>({
  status: Joi.string().valid("menunggu", "disetujui", "ditolak").label("Status"),
  tipe: Joi.string().valid("restock", "ubah_batch").label("Tipe"),
  q: Joi.string().trim().max(PANJANG_CARI).allow("").label("Pencarian"),
  cabangId: idPositif("Cabang"),
  halaman,
  per,
});

export const skemaTandaiTinjauan = Joi.object<InputTandaiTinjauan>({
  status: Joi.string().valid("ditinjau", "ditandai").required().label("Status"),
  catatan,
});

export const skemaFilterTinjauan = Joi.object<FilterTinjauan>({
  status: Joi.string().valid("belum_ditinjau", "ditinjau", "ditandai").label("Status"),
  jenis: Joi.string().valid("diskon", "void", "susulan", "transfer").label("Jenis"),
  cabangId: idPositif("Cabang"),
  dari: Joi.date().label("Tanggal awal"),
  sampai: Joi.date().min(Joi.ref("dari")).label("Tanggal akhir").messages({
    "date.min": "Tanggal akhir tidak boleh sebelum tanggal awal",
  }),
  halaman,
  per,
});

export const skemaFilterBatch = Joi.object<FilterBatch>({
  produkId: idPositif("Produk").required(),
  cabangId: idPositif("Cabang"),
});
