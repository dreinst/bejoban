/**
 * Aturan bisnis kelola pengguna yang butuh keadaan akun, dipisah dari server supaya bisa diuji tanpa database.
 * Setiap fungsi mengembalikan pelanggaran pertama ({ kolom, pesan }) atau null kalau boleh.
 */
import type { Peran } from "@/features/auth/peran";

export type Pelanggaran = { kolom: string; pesan: string };

type Akun = { id: number; peran: Peran; cabangId: number | null; aktif: boolean };

/** Cabang yang disimpan untuk peran tertentu: admin wajib punya cabang, owner selalu null. */
export function cabangUntukPeran(
  peran: Peran,
  cabangId: number | null | undefined,
): { cabangId: number | null } | Pelanggaran {
  if (peran === "owner") return { cabangId: null };
  if (!cabangId) return { kolom: "cabangId", pesan: "Cabang wajib dipilih untuk admin" };
  return { cabangId };
}

export function apakahPelanggaran(x: object): x is Pelanggaran {
  return "pesan" in x;
}

/**
 * Cek perubahan peran dan status sebuah akun oleh owner `pelakuId`.
 * `ownerAktifLain` adalah jumlah owner aktif selain akun yang diubah, dibaca di dalam transaksi yang mengunci baris owner.
 */
export function cekPerubahanAkun(
  pelakuId: number,
  lama: Akun,
  baru: Pick<Akun, "peran" | "aktif">,
  ownerAktifLain: number,
): Pelanggaran | null {
  if (lama.id === pelakuId) {
    if (!baru.aktif) return { kolom: "aktif", pesan: "Kamu tidak bisa menonaktifkan akunmu sendiri" };
    if (baru.peran !== lama.peran) return { kolom: "peran", pesan: "Kamu tidak bisa mengubah peranmu sendiri" };
  }
  const tadinyaOwnerAktif = lama.peran === "owner" && lama.aktif;
  const tetapOwnerAktif = baru.peran === "owner" && baru.aktif;
  if (tadinyaOwnerAktif && !tetapOwnerAktif && ownerAktifLain === 0) {
    return {
      kolom: baru.aktif ? "peran" : "aktif",
      pesan: "Harus tetap ada minimal satu owner aktif. Tambahkan owner lain dulu.",
    };
  }
  return null;
}

/** Owner mengganti sandi akun lain tanpa sandi lama. Sandinya sendiri wajib lewat halaman Akun yang meminta sandi lama. */
export function cekGantiSandiOleh(pelakuId: number, targetId: number): Pelanggaran | null {
  if (pelakuId === targetId) {
    return { kolom: "sandiBaru", pesan: "Untuk sandimu sendiri, pakai halaman Akun saya yang meminta sandi lama." };
  }
  return null;
}
