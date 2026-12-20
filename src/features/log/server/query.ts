import Joi from "joi";
import type { Prisma } from "@/generated/prisma/client";
import type { DetailGalatHttp } from "../galat-http";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import type { FilterLog } from "../skema";
import { rincianGalatHttp, rincianLog } from "../format";

const skemaDetail = Joi.object<DetailGalatHttp>({
  status: Joi.number().integer().min(400).max(599),
  kode: Joi.string(),
  metode: Joi.string(),
  jalur: Joi.string().pattern(/^\/[^?#]*$/),
  pesan: Joi.string(),
  hulu: Joi.valid("layanan-ai", null),
  durasiMs: Joi.number().min(0).allow(null),
  jumlah: Joi.number().integer().positive(),
  idPermintaan: Joi.string(),
  cabangId: Joi.number().integer().allow(null),
});

function bacaDetailHttp(detail: Prisma.JsonValue) {
  const { error, value } = skemaDetail.validate(detail, {
    convert: false, presence: "required", stripUnknown: { objects: true },
  });
  return error ? null : value;
}

function pastikanOwner(sesi: Sesi) {
  if (sesi.peran !== "owner") throw new GalatApi(403, "DITOLAK", "Log aktivitas hanya dapat dibuka owner.");
}

export async function ambilLog(tx: Prisma.TransactionClient, sesi: Sesi, filter: FilterLog) {
  pastikanOwner(sesi);
  const { status, jalur } = filter;
  const syarat: Prisma.LogAktivitasWhereInput[] = [];
  if (status) {
    const awal = Number(status[0]) * 100;
    const batas = status.endsWith("xx") ? { gte: awal, lt: awal + 100 } : { equals: Number(status) };
    syarat.push({ detail: { path: "$.status", ...batas } });
  }
  // MySQL memakai LIKE untuk string_contains. Garis bawah pada jalur harus cocok secara harfiah.
  if (jalur) syarat.push({ detail: { path: "$.jalur", string_contains: jalur.replaceAll("_", "\\_") } });
  const where: Prisma.LogAktivitasWhereInput = {
    waktu: { gte: new Date(`${filter.dari}T00:00:00+07:00`), lte: new Date(`${filter.sampai}T23:59:59.999+07:00`) },
    penggunaId: filter.penggunaId,
    aksi: syarat.length ? "galat_http" : filter.aksi,
    AND: syarat,
  };
  const per = 20;
  const total = await tx.logAktivitas.count({ where });
  const halaman = Math.min(filter.halaman, Math.max(1, Math.ceil(total / per)));
  const catatan = await tx.logAktivitas.findMany({
    where, orderBy: [{ waktu: "desc" }, { id: "desc" }], skip: (halaman - 1) * per, take: per,
    select: { id: true, waktu: true, aksi: true, entitas: true, detail: true, pengguna: { select: { id: true, username: true, nama: true, peran: true } } },
  });
  const baris = catatan.map(({ detail, waktu, ...sisa }) => {
    const http = sisa.aksi === "galat_http";
    const galatHttp = http ? bacaDetailHttp(detail) : null;
    const rincian = http ? rincianGalatHttp(galatHttp) : rincianLog(detail);
    return { ...sisa, waktu: waktu.toISOString(), galatHttp, rincian };
  });
  return { baris, meta: { halaman, per, total } };
}

export async function pilihanLog(tx: Prisma.TransactionClient, sesi: Sesi) {
  pastikanOwner(sesi);
  const [pengguna, aksi] = await Promise.all([
    tx.pengguna.findMany({ orderBy: { username: "asc" }, select: { id: true, username: true, nama: true } }),
    tx.logAktivitas.groupBy({ by: ["aksi"], orderBy: { aksi: "asc" } }),
  ]);
  return { pengguna, aksi: aksi.map((a) => a.aksi) };
}

export type DaftarLog = Awaited<ReturnType<typeof ambilLog>>;
export type PilihanLog = Awaited<ReturnType<typeof pilihanLog>>;
