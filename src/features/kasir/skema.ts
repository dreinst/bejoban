import Joi from "joi";
import type { InputTransaksi, NotaSusulan } from "./tipe";
import { tanggalWIB } from "@/lib/waktu";

const tanggalKalender = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((nilai: string, h) => {
  const tanggal = new Date(`${nilai}T00:00:00+07:00`);
  return !Number.isFinite(+tanggal) || nilai < "1970-01-01" || tanggalWIB(tanggal) !== nilai ? h.error("any.invalid") : nilai;
});

export type FilterEksporKasir = { dari: string; sampai: string; cabangId?: number; status: "selesai" | "void" | "semua" };
export const skemaEksporKasir = Joi.object<FilterEksporKasir>({
  dari: tanggalKalender.required(), sampai: tanggalKalender.required(),
  cabangId: Joi.number().integer().positive().empty(""),
  status: Joi.string().valid("selesai", "void", "semua").default("selesai"),
}).custom((nilai: FilterEksporKasir, h) => nilai.dari > nilai.sampai ? h.error("any.invalid") : nilai);

const waktuSusulan = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/).custom((nilai: string, h) => {
  const date = nilai.slice(0, 10);
  const d = new Date(nilai);
  return !Number.isFinite(+d) || +d > Date.now() || date < "1970-01-01" || tanggalKalender.validate(date).error ? h.error("any.invalid") : d.toISOString();
}).messages({ "any.invalid": "Waktu nota harus valid dan tidak boleh di masa depan", "string.pattern.base": "Waktu nota wajib menyertakan tanggal, jam, dan zona waktu" });
export const skemaNotaSusulan = Joi.object<NotaSusulan>({
  nomorManual: Joi.string().trim().uppercase().min(1).max(40).required(),
  waktuTransaksi: waktuSusulan.required(),
  alasan: Joi.string().trim().min(3).max(100).required(),
});

export const skemaCariKasir = Joi.object<{ cabangId?: number; q?: string; pada?: string }>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(80).allow(""),
  pada: waktuSusulan,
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
