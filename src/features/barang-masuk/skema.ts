/**
 * Skema Joi area barang masuk. Dipakai route handler (lewat `validasi`) dan form klien (lewat `joiResolver(skema, opsiJoi)`).
 */
import Joi from "joi";
import { tanggalWIB } from "@/lib/waktu";
import type { BarisBarangMasukInput, FilterBarangMasuk, InputBarangMasuk } from "./tipe";

const PANJANG_PEMASOK = 100;
const PANJANG_ALASAN = 200;
const PANJANG_CARI = 60;
const BARIS_TERBANYAK = 50;
const JUMLAH_TERBESAR = 100_000;
const HARGA_TERBESAR = 999_999_999_999;
const PER_TERBESAR = 100;
/** Toleransi jam perangkat yang sedikit maju dari jam server. */
const TOLERANSI_MASA_DEPAN_MS = 5 * 60 * 1000;

const idPositif = (label: string) => Joi.number().integer().greater(0).label(label);

const harga = (label: string) =>
  Joi.number()
    .integer()
    .min(1)
    .max(HARGA_TERBESAR)
    .required()
    .label(label)
    .messages({ "number.base": `${label} wajib diisi`, "number.min": `${label} harus lebih dari 0` });

function tanggalTerimaSah(nilai: Date, helpers: Joi.CustomHelpers): Date | Joi.ErrorReport {
  if (nilai.getTime() > Date.now() + TOLERANSI_MASA_DEPAN_MS) return helpers.error("tanggal.masaDepan");

  // Dibandingkan per tanggal WIB karena tanggal pesan tidak punya jam.
  const induk: { tanggalPesan?: unknown } = helpers.state.ancestors[0] ?? {};
  const pesan = induk.tanggalPesan;
  if (!(pesan instanceof Date) && typeof pesan !== "string") return nilai;
  if (tanggalWIB(nilai) < tanggalWIB(pesan)) return helpers.error("tanggal.sebelumPesan");
  return nilai;
}

const skemaBaris = Joi.object<BarisBarangMasukInput>({
  produkId: idPositif("Produk").required().messages({ "number.base": "Produk wajib dipilih" }),
  satuanId: idPositif("Satuan").required().messages({ "number.base": "Satuan wajib dipilih" }),
  jumlah: Joi.number()
    .integer()
    .min(1)
    .max(JUMLAH_TERBESAR)
    .required()
    .label("Jumlah")
    .messages({ "number.base": "Jumlah wajib diisi", "number.min": "Jumlah harus lebih dari 0" }),
  hargaBeliSatuan: harga("Harga beli"),
  hargaJual: harga("Harga jual"),
  alasanHarga: Joi.string().trim().max(PANJANG_ALASAN).allow("").label("Alasan harga"),
});

export const skemaBarangMasuk = Joi.object<InputBarangMasuk>({
  cabangId: idPositif("Cabang"),
  pemasok: Joi.string().trim().min(1).max(PANJANG_PEMASOK).required().label("Pemasok"),
  jenisPemasok: Joi.string().valid("distributor", "rekanan").required().label("Jenis pemasok"),
  tanggalPesan: Joi.date().allow(null).label("Tanggal pesan"),
  tanggalTerima: Joi.date()
    .default(() => new Date())
    .custom(tanggalTerimaSah)
    .label("Tanggal terima")
    .messages({
      "tanggal.masaDepan": "Tanggal terima tidak boleh di masa depan",
      "tanggal.sebelumPesan": "Tanggal terima tidak boleh sebelum tanggal pesan",
    }),
  baris: Joi.array()
    .items(skemaBaris)
    .min(1)
    .max(BARIS_TERBANYAK)
    .unique("produkId")
    .required()
    .label("Daftar barang")
    .messages({
      "array.min": "Tambahkan minimal satu barang",
      "array.unique": "Produk yang sama hanya boleh muncul sekali dalam satu dokumen",
    }),
});

export const skemaFilterBarangMasuk = Joi.object<FilterBarangMasuk>({
  dari: Joi.date().label("Dari tanggal"),
  sampai: Joi.date().min(Joi.ref("dari")).label("Sampai tanggal"),
  cabangId: idPositif("Cabang"),
  produkId: idPositif("Produk"),
  pemasok: Joi.string().trim().max(PANJANG_CARI).allow("").label("Pemasok"),
  halaman: Joi.number().integer().min(1).label("Halaman"),
  per: Joi.number().integer().min(1).max(PER_TERBESAR).label("Per halaman"),
});
