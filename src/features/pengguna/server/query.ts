import "server-only";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { CabangPilihan, PenggunaDto } from "../tipe";

export const PILIH_PENGGUNA = {
  id: true,
  username: true,
  nama: true,
  peran: true,
  cabangId: true,
  aktif: true,
  cabang: { select: { nama: true } },
} as const;

type BarisPengguna = {
  id: number;
  username: string;
  nama: string | null;
  peran: PenggunaDto["peran"];
  cabangId: number | null;
  aktif: boolean;
  cabang: { nama: string } | null;
};

export function kePenggunaDto(p: BarisPengguna, sesi: Pick<Sesi, "uid">): PenggunaDto {
  return {
    id: p.id,
    username: p.username,
    nama: p.nama,
    peran: p.peran,
    cabangId: p.cabangId,
    namaCabang: p.cabang?.nama ?? null,
    aktif: p.aktif,
    diriSendiri: p.id === sesi.uid,
  };
}

/** Semua akun (jumlahnya kecil, jadi tanpa halaman). Yang aktif di atas, lalu owner, lalu urut username. */
export async function daftarPengguna(sesi: Sesi): Promise<PenggunaDto[]> {
  const baris = await db.pengguna.findMany({
    orderBy: [{ aktif: "desc" }, { peran: "desc" }, { username: "asc" }],
    select: PILIH_PENGGUNA,
  });
  return baris.map((p) => kePenggunaDto(p, sesi));
}

export async function daftarCabang(): Promise<CabangPilihan[]> {
  return db.cabang.findMany({ orderBy: { id: "asc" }, select: { id: true, nama: true } });
}
