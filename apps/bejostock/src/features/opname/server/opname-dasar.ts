/**
 * Bagian bersama transaksi opname: kunci baris opname, cek cabang dan status, serta log.
 * Sengaja tanpa "server-only" supaya bisa diuji dengan node:test terhadap MySQL.
 */
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";
import { LABEL_STATUS } from "../label";
import type { PelakuOpname, StatusOpname } from "../tipe";

export type Tx = Prisma.TransactionClient;
export type HasilTx<T> = { hasil: T; event: EventRealtime[] };

export type OpnameTerkunci = { id: number; nomor: string; cabangId: number; status: StatusOpname };

/**
 * Kunci baris opname sampai transaksi selesai. Semua aksi yang mengubah satu opname lewat sini, jadi simpan draf,
 * kirim, kembalikan, dan finalisasi pada opname yang sama berjalan bergiliran.
 */
export async function kunciOpname(tx: Tx, id: number): Promise<OpnameTerkunci> {
  const baris = await tx.$queryRaw<{ id: number; nomor: string; cabangId: number; status: StatusOpname }[]>`
    SELECT id, nomor, cabang_id AS cabangId, status
    FROM stok_opname
    WHERE id = ${id}
    FOR UPDATE`;
  const o = baris[0];
  if (!o) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Opname tidak ditemukan.");
  return { id: Number(o.id), nomor: o.nomor, cabangId: Number(o.cabangId), status: o.status };
}

export function pastikanCabangOpname(pelaku: PelakuOpname, opname: OpnameTerkunci): void {
  if (pelaku.peran === "owner") return;
  if (pelaku.cabangId === opname.cabangId) return;
  throw new GalatApi(403, "DITOLAK", "Kamu hanya bisa mengelola opname cabangmu sendiri.");
}

export function pastikanStatus(opname: Pick<OpnameTerkunci, "status">, harus: StatusOpname): void {
  if (opname.status === harus) return;
  const pesan = `Opname berstatus ${LABEL_STATUS[opname.status]}, aksi ini hanya untuk status ${LABEL_STATUS[harus]}.`;
  throw new GalatApi(409, "KONFLIK", pesan, { status: opname.status });
}

/** Kunci opname draf milik cabang admin. Dipakai semua aksi pengisian draf. */
export async function kunciDraf(tx: Tx, pelaku: PelakuOpname, id: number): Promise<OpnameTerkunci> {
  const opname = await kunciOpname(tx, id);
  pastikanCabangOpname(pelaku, opname);
  pastikanStatus(opname, "DRAFT");
  return opname;
}

export async function catatLogOpname(
  tx: Tx,
  pelaku: PelakuOpname,
  aksi: string,
  detail: Prisma.InputJsonObject,
): Promise<void> {
  await tx.logAktivitas.create({ data: { penggunaId: pelaku.uid, aksi, entitas: "stok_opname", detail } });
}

export function eventDiputuskan(opname: OpnameTerkunci, status: StatusOpname): EventRealtime<"opname:diputuskan"> {
  return {
    ruang: `cabang:${opname.cabangId}`,
    nama: "opname:diputuskan",
    data: { id: opname.id, nomor: opname.nomor, status },
  };
}
