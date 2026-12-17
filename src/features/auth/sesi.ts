import "server-only";
import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { catatAktivitas } from "./log";
import { bolehBukaHalaman, sesiMasihSesuai, type Sesi } from "./peran";
import { bacaToken, buatToken, NAMA_COOKIE, opsiCookie } from "./token";

/** `nama` boleh kosong untuk akun lama; tampilkan lewat `namaTampil` (peran.ts). */
export type SesiLengkap = Sesi & { nama: string | null; namaCabang: string | null };

/**
 * Sesi yang sah untuk permintaan ini, atau null. Token dicek lalu akun dibaca ulang dari database, jadi akun yang
 * dinonaktifkan, dihapus, atau diubah peran dan cabangnya langsung kehilangan akses walau tokennya masih berlaku.
 * Peran atau cabang yang berubah membuat sesi berakhir (lihat `sesiMasihSesuai`), sehingga pengguna masuk ulang
 * dan proxy mendapat token baru.
 * Dibungkus `cache` supaya layout, halaman, dan komponen di satu permintaan hanya membaca database sekali.
 */
export const ambilSesi = cache(async (): Promise<SesiLengkap | null> => {
  const hasil = await bacaToken((await cookies()).get(NAMA_COOKIE)?.value);
  if (hasil.status !== "sah") return null;
  const akun = await db.pengguna.findUnique({
    where: { id: hasil.isi.uid },
    select: {
      id: true,
      username: true,
      nama: true,
      peran: true,
      cabangId: true,
      aktif: true,
      cabang: { select: { nama: true } },
    },
  });
  if (!akun || !akun.aktif) return null;
  // Admin tanpa cabang adalah data rusak: tolak daripada memberi akses lintas cabang.
  if (akun.peran === "admin" && akun.cabangId === null) return null;
  if (!sesiMasihSesuai(hasil.isi, akun)) return null;
  return {
    uid: akun.id,
    username: akun.username,
    nama: akun.nama,
    peran: akun.peran,
    cabangId: akun.peran === "owner" ? null : akun.cabangId,
    namaCabang: akun.cabang?.nama ?? null,
  };
});

/** Wajib masuk. Kalau belum, arahkan ke halaman masuk. */
export async function wajibSesi(): Promise<SesiLengkap> {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/masuk");
  return sesi;
}

/**
 * Penjaga halaman di server. Panggil di setiap halaman di dalam src/app/(aplikasi) (lewat komponen `Dijaga`).
 * Peran yang tidak boleh mendapat 403 dan percobaannya dicatat di log aktivitas.
 */
export async function wajibAkses(jalur: string): Promise<SesiLengkap> {
  const sesi = await wajibSesi();
  if (!bolehBukaHalaman(sesi, jalur)) {
    await catatAktivitas(sesi.uid, "akses_ditolak", "halaman", { jalur });
    forbidden();
  }
  return sesi;
}

export class GalatAkses extends Error {
  constructor(message = "Kamu tidak punya hak untuk aksi ini") {
    super(message);
    this.name = "GalatAkses";
  }
}

/**
 * Penjaga aksi server dan route API. `boleh` menerima sesi dan mengembalikan true kalau aksinya diizinkan,
 * misalnya `(s) => bolehUbahStokCabang(s, cabangId)`. Melempar GalatAkses kalau tidak boleh.
 */
export async function wajibAksi(boleh: (s: SesiLengkap) => boolean, keterangan?: string): Promise<SesiLengkap> {
  const sesi = await ambilSesi();
  if (!sesi) throw new GalatAkses("Sesi berakhir, silakan masuk lagi");
  if (!boleh(sesi)) {
    await catatAktivitas(sesi.uid, "aksi_ditolak", "aksi", { keterangan: keterangan ?? null });
    throw new GalatAkses();
  }
  return sesi;
}

export async function simpanSesi(isi: Pick<Sesi, "uid" | "peran" | "cabangId">): Promise<void> {
  (await cookies()).set(NAMA_COOKIE, await buatToken(isi), opsiCookie);
}

export async function hapusSesi(): Promise<void> {
  (await cookies()).delete(NAMA_COOKIE);
}
