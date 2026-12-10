import Joi from "joi";
import type { InputTransaksi } from "./tipe";

export const skemaCariKasir = Joi.object<{ cabangId?: number; q?: string }>({
  cabangId: Joi.number().integer().positive(),
  q: Joi.string().trim().max(80).allow(""),
});

export const skemaTransaksi = Joi.object<InputTransaksi>({
  cabangId: Joi.number().integer().positive(),
  metodeBayar: Joi.string().valid("tunai", "qris", "debit").required(),
  perkiraanTotal: Joi.string().pattern(/^[1-9]\d{0,11}$/).required(),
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
