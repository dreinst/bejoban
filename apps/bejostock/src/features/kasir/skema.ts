import Joi from "joi";
import type { InputTransaksi, NotaSusulan } from "./tipe";
import { skemaTanggalKalender as tanggalKalender } from "@/lib/skema-tanggal";
import { BATAS_UMUR_NOTA_HARI, waktuSusulanValid } from "./waktu-susulan";

export type FilterEksporKasir = { dari: string; sampai: string; cabangId?: number; status: "selesai" | "void" | "semua" };
export const skemaEksporKasir = Joi.object<FilterEksporKasir>({
  dari: tanggalKalender.required(), sampai: tanggalKalender.required(),
  cabangId: Joi.number().integer().positive().empty(""),
  status: Joi.string().valid("selesai", "void", "semua").default("selesai"),
}).custom((nilai: FilterEksporKasir, h) => nilai.dari > nilai.sampai ? h.error("any.invalid") : nilai);

const waktuSusulan = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/).custom((nilai: string, h) => {
  const date = nilai.slice(0, 10);
  const d = new Date(nilai);
  return !waktuSusulanValid(d) || tanggalKalender.validate(date).error ? h.error("any.invalid") : d.toISOString();
}).messages({ "any.invalid": `Waktu nota harus valid, maksimal ${BATAS_UMUR_NOTA_HARI} hari ke belakang, dan tidak boleh di masa depan`, "string.pattern.base": "Waktu nota wajib menyertakan tanggal, jam, dan zona waktu" });
export const skemaNotaSusulan = Joi.object<NotaSusulan>({
  nomorManual: Joi.string().trim().uppercase().min(1).max(40).required(),
  waktuTransaksi: waktuSusulan.required(),
  alasan: Joi.string().trim().min(3).max(100).required(),
});

export type FilterCariKasir = { cabangId?: number; q?: string; pada?: string; produkId?: number[]; jumlah?: number[] };
export const skemaCariKasir = Joi.object<FilterCariKasir>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(80).allow(""),
  pada: waktuSusulan,
  produkId: Joi.array().items(Joi.number().integer().min(1).max(2147483647)).min(1).max(20).unique(),
  jumlah: Joi.array().items(Joi.number().integer().min(1).max(1000)).min(1).max(20),
}).oxor("q", "produkId").with("jumlah", "produkId").custom((filter: FilterCariKasir, h) => {
  if (filter.jumlah && filter.jumlah.length !== filter.produkId?.length) {
    return h.message({ custom: "Setiap produk keranjang harus punya satu jumlah." });
  }
  return filter;
}).messages({
  "object.oxor": "Gunakan pencarian kata atau daftar produk keranjang, tidak keduanya.",
  "object.with": "Jumlah hanya dapat dikirim bersama daftar produk keranjang.",
});

export type FilterTransaksi = { cabangId?: number; q?: string; halaman: number };
export const skemaDaftarTransaksi = Joi.object<FilterTransaksi>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(40).allow(""),
  halaman: Joi.number().integer().min(1).max(1000000).default(1),
});

export const skemaVoidTransaksi = Joi.object<{ alasan: string }>({
  alasan: Joi.string().trim().min(3).max(120).required(),
});

export const skemaTransaksi = Joi.object<InputTransaksi>({
  cabangId: Joi.number().integer().positive(),
  metodeBayar: Joi.string().valid("tunai", "qris", "debit").required(),
  perkiraanTotal: Joi.string().pattern(/^(0|[1-9]\d{0,11})$/).required(),
  susulan: skemaNotaSusulan,
  diskon: Joi.object({
    jenis: Joi.string().valid("persen", "nominal").required(),
    nilai: Joi.string().trim().when("jenis", {
      is: "persen", then: Joi.string().pattern(/^\d{1,3}(\.\d{1,2})?$/), otherwise: Joi.string().pattern(/^\d{1,12}$/),
    }).required(),
    alasan: Joi.string().trim().max(100).allow("").default(""),
  }),
  idempotencyKey: Joi.string().guid({ version: "uuidv4" }).required(),
  baris: Joi.array()
    .items(
      Joi.object({
        produkId: Joi.number().integer().positive().required(),
        jumlah: Joi.number().integer().min(1).max(1000).required(),
      }),
    )
    .min(1)
    .max(20)
    .unique("produkId")
    .required(),
});
