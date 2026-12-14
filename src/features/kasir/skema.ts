import Joi from "joi";
import type { InputTransaksi } from "./tipe";

export const skemaCariKasir = Joi.object<{ cabangId?: number; q?: string }>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(80).allow(""),
});

export type FilterTransaksi = { cabangId?: number; q?: string; halaman: number };
export const skemaDaftarTransaksi = Joi.object<FilterTransaksi>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(30).allow(""),
  halaman: Joi.number().integer().min(1).max(1000000).default(1),
});

export const skemaVoidTransaksi = Joi.object<{ alasan: string }>({
  alasan: Joi.string().trim().min(3).max(120).required(),
});

export const skemaTransaksi = Joi.object<InputTransaksi>({
  cabangId: Joi.number().integer().positive(),
  metodeBayar: Joi.string().valid("tunai", "qris", "debit").required(),
  perkiraanTotal: Joi.string().pattern(/^(0|[1-9]\d{0,11})$/).required(),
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
