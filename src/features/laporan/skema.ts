import Joi from "joi";
import { skemaTanggalKalender } from "@/lib/skema-tanggal";

export type FilterLaporan = { dari: string; sampai: string; cabangId?: number; kelompok: "harian" | "bulanan"; halamanStok: number };
export const skemaLaporan = Joi.object<FilterLaporan>({
  dari: skemaTanggalKalender.required(), sampai: skemaTanggalKalender.required(),
  cabangId: Joi.number().integer().positive().empty(""),
  kelompok: Joi.string().valid("harian", "bulanan").default("harian"),
  halamanStok: Joi.number().integer().min(1).max(1000000).default(1),
}).custom((v: FilterLaporan, h) => {
  if (v.dari > v.sampai) return h.message({ custom: "Tanggal awal tidak boleh setelah tanggal akhir." });
  if ((+new Date(`${v.sampai}T00:00:00+07:00`) - +new Date(`${v.dari}T00:00:00+07:00`)) / 86400000 + 1 > 366) {
    return h.message({ custom: "Rentang laporan maksimal 366 hari. Persempit pilihan tanggal." });
  }
  return v;
});
