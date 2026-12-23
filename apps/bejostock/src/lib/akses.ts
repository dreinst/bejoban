import "server-only";
import { catatAktivitas } from "@/features/auth/log";
import { ambilSesi, type SesiLengkap } from "@/features/auth/sesi";
import { GalatApi } from "./api";

/**
 * Penjaga akses untuk route handler /api/v1 (docs/prd/00-konteks-umum.md bagian 4).
 * Dibangun di atas sesi milik Andrew (src/features/auth/sesi.ts), tetapi melempar GalatApi (401/403)
 * alih-alih redirect, supaya klien API menerima JSON.
 *
 * Catatan kontrak: id pengguna di sesi bernama `uid` (PRD menulis `penggunaId`). Owner: cabangId null.
 */
export type Sesi = SesiLengkap;
export type Peran = Sesi["peran"];

/** Wajib masuk. Tanpa sesi: 401 BELUM_MASUK. */
export async function wajibSesi(): Promise<Sesi> {
  const sesi = await ambilSesi();
  if (!sesi) throw new GalatApi(401, "BELUM_MASUK", "Sesi berakhir, silakan masuk lagi.");
  return sesi;
}

/** Wajib salah satu peran. Peran lain: 403 DITOLAK, dicatat di log aktivitas. */
export async function wajibPeran(...peran: Peran[]): Promise<Sesi> {
  const sesi = await wajibSesi();
  if (!peran.includes(sesi.peran)) {
    await catatAktivitas(sesi.uid, "aksi_ditolak", "peran", { dibutuhkan: peran.join(","), peran: sesi.peran });
    throw new GalatApi(403, "DITOLAK", "Kamu tidak punya hak untuk aksi ini.");
  }
  return sesi;
}

/** Admin hanya boleh cabangnya sendiri; owner boleh semua. Selain itu 403. */
export function pastikanCabang(sesi: Pick<Sesi, "peran" | "cabangId">, cabangId: number): void {
  if (sesi.peran === "owner") return;
  if (sesi.cabangId !== cabangId) {
    throw new GalatApi(403, "DITOLAK", "Kamu hanya bisa mengelola cabangmu sendiri.");
  }
}

/**
 * Cabang yang dipakai sebuah aksi. Admin selalu cabang dari sesi (nilai dari body diabaikan);
 * owner wajib menyebut cabangnya. Admin tanpa cabang (data akun rusak) ditolak, bukan diteruskan sebagai null.
 */
export function cabangAksi(sesi: Pick<Sesi, "peran" | "cabangId">, cabangIdDiminta?: number | null): number {
  if (sesi.peran === "admin") return cabangAdmin(sesi.cabangId);
  if (!cabangIdDiminta) throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", { cabangId: "Cabang wajib dipilih" });
  return cabangIdDiminta;
}

function cabangAdmin(cabangId: number | null): number {
  if (cabangId === null) throw new GalatApi(403, "DITOLAK", "Akun admin ini belum terhubung ke cabang.");
  return cabangId;
}
