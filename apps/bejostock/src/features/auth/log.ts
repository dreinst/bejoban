import { db } from "@/lib/db";

/**
 * Catat ke log_aktivitas. Kegagalan mencatat tidak boleh menggagalkan aksi utama, jadi galatnya hanya ditulis ke konsol.
 */
export async function catatAktivitas(
  penggunaId: number,
  aksi: string,
  entitas: string,
  detail?: Record<string, string | number | boolean | null>,
): Promise<void> {
  try {
    await db.logAktivitas.create({ data: { penggunaId, aksi, entitas, detail: detail ?? undefined } });
  } catch (e) {
    console.error("Gagal mencatat log aktivitas", e);
  }
}
