import Joi from "joi";
import { skemaTanggalKalender } from "@/lib/skema-tanggal";

export type FilterLog = {
  dari: string;
  sampai: string;
  penggunaId?: number;
  aksi?: string;
  status?: string;
  jalur?: string;
  halaman: number;
};
export const skemaLog = Joi.object<FilterLog>({
  dari: skemaTanggalKalender.required(), sampai: skemaTanggalKalender.required(),
  penggunaId: Joi.number().integer().positive().max(2147483647).empty(""),
  aksi: Joi.string().trim().max(60).empty(""),
  status: Joi.string().trim().lowercase().pattern(/^[45](?:xx|\d{2})$/).empty("").messages({
    "string.pattern.base": "Isi status dengan 4xx, 5xx atau kode 400 sampai 599.",
  }),
  jalur: Joi.string().trim().max(200).pattern(/^[\w/:.-]+$/).empty("").label("Jalur").messages({
    "string.pattern.base": "Isi jalur atau bagiannya tanpa spasi, kueri atau fragmen.",
  }),
  halaman: Joi.number().integer().min(1).max(1000000).default(1),
}).custom((v: FilterLog, h) => {
  if ((v.status || v.jalur) && v.aksi && v.aksi !== "galat_http") {
    return h.message({ custom: "Pilih Galat HTTP atau kosongkan status dan jalur untuk aktivitas lain." });
  }
  if (v.dari > v.sampai) return h.message({ custom: "Tanggal awal tidak boleh setelah tanggal akhir." });
  if ((+new Date(`${v.sampai}T00:00:00+07:00`) - +new Date(`${v.dari}T00:00:00+07:00`)) / 86400000 + 1 > 366) {
    return h.message({ custom: "Rentang log maksimal 366 hari. Persempit pilihan tanggal." });
  }
  return v;
});
