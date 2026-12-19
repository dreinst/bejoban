import type { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import type { FilterLog } from "../skema";
import { rincianLog } from "../format";

function pastikanOwner(sesi: Sesi) {
  if (sesi.peran !== "owner") throw new GalatApi(403, "DITOLAK", "Log aktivitas hanya dapat dibuka owner.");
}

export async function ambilLog(tx: Prisma.TransactionClient, sesi: Sesi, filter: FilterLog) {
  pastikanOwner(sesi);
  const where: Prisma.LogAktivitasWhereInput = {
    waktu: { gte: new Date(`${filter.dari}T00:00:00+07:00`), lte: new Date(`${filter.sampai}T23:59:59.999+07:00`) },
    penggunaId: filter.penggunaId, aksi: filter.aksi,
  };
  const per = 20;
  const total = await tx.logAktivitas.count({ where });
  const halaman = Math.min(filter.halaman, Math.max(1, Math.ceil(total / per)));
  const catatan = await tx.logAktivitas.findMany({
    where, orderBy: [{ waktu: "desc" }, { id: "desc" }], skip: (halaman - 1) * per, take: per,
    select: { id: true, waktu: true, aksi: true, entitas: true, detail: true, pengguna: { select: { id: true, username: true, nama: true, peran: true } } },
  });
  return { baris: catatan.map(({ detail, waktu, ...sisa }) => ({ ...sisa, waktu: waktu.toISOString(), rincian: rincianLog(detail) })), meta: { halaman, per, total } };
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
