import "server-only";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { CabangPilihan, PenggunaDto } from "../tipe";
import { kePenggunaDto, PILIH_PENGGUNA } from "./dto";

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
