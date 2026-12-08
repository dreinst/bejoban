import "server-only";
import type { SesiLengkap } from "@/features/auth/sesi";
import { ambilDaftarCabang } from "@/features/produk/server/query";

export type PilihanCabangSesi = { id: number; nama: string }[];

/** Pilihan cabang untuk form dan saringan: admin hanya cabangnya, owner semua cabang. */
export async function cabangUntukSesi(sesi: SesiLengkap): Promise<PilihanCabangSesi> {
  if (sesi.peran === "owner") return ambilDaftarCabang();
  if (sesi.cabangId === null) return [];
  return [{ id: sesi.cabangId, nama: sesi.namaCabang ?? "" }];
}
