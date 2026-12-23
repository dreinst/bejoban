import Joi from "joi";
import { tanggalWIB } from "./waktu";

export const skemaTanggalKalender = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((nilai: string, h) => {
  const tanggal = new Date(`${nilai}T00:00:00+07:00`);
  return !Number.isFinite(+tanggal) || nilai < "1970-01-01" || tanggalWIB(tanggal) !== nilai ? h.error("any.invalid") : nilai;
});
