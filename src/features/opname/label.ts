/** Label status dan alasan opname. Dipakai pesan galat server dan tampilan klien. */
import type { AlasanSelisih, StatusOpname } from "./tipe";

export const LABEL_STATUS: Record<StatusOpname, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu owner",
  FINALIZED: "Final",
};

export const LABEL_ALASAN: Record<AlasanSelisih, string> = {
  rusak: "Rusak",
  hilang: "Hilang",
  salah_catat: "Salah catat",
};

export const DAFTAR_ALASAN: AlasanSelisih[] = ["rusak", "hilang", "salah_catat"];

type VarianBadge = "default" | "secondary" | "outline" | "destructive" | "sukses" | "peringatan" | "gelap";

export const VARIAN_STATUS: Record<StatusOpname, VarianBadge> = {
  DRAFT: "secondary",
  SUBMITTED: "peringatan",
  FINALIZED: "sukses",
};

/** "+3" untuk plus, "-2" untuk minus, "0" bila sama. */
export function teksSelisih(selisih: number): string {
  if (selisih > 0) return `+${selisih}`;
  return String(selisih);
}

/** Kelas warna selisih: minus merah, plus hijau, nol abu-abu. */
export function warnaSelisih(selisih: number): string {
  if (selisih < 0) return "text-error-fg";
  if (selisih > 0) return "text-success-fg";
  return "text-fg-muted";
}

/**
 * Warna badge alasan. Rusak dan hilang sama-sama kehilangan barang, tetapi dibedakan supaya owner cepat memindai
 * penyebabnya; salah catat netral karena barangnya ada.
 */
export const KELAS_ALASAN: Record<AlasanSelisih, string> = {
  rusak: "border-error-line bg-error-bg text-error-fg",
  hilang: "border-warning-line bg-warning-bg text-warning-fg",
  salah_catat: "border-info-line bg-info-bg text-info-fg",
};
