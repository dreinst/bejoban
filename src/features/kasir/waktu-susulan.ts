import { tz } from "@date-fns/tz";
import { format } from "date-fns";

export const BATAS_UMUR_NOTA_HARI = 30;
const UMUR_MAKSIMUM_MS = BATAS_UMUR_NOTA_HARI * 24 * 60 * 60 * 1000;

/** Batas bergerak 30 x 24 jam, termasuk kedua ujung rentang. */
export function waktuSusulanValid(waktu: Date, sekarang = Date.now()): boolean {
  return Number.isFinite(+waktu) && +waktu >= sekarang - UMUR_MAKSIMUM_MS && +waktu <= sekarang;
}

/** Input datetime-local memakai menit WIB; bulatkan awal ke atas agar tidak menawarkan menit kedaluwarsa. */
export function batasInputWaktuSusulan(sekarang = Date.now()): { min: string; max: string } {
  const min = Math.ceil((sekarang - UMUR_MAKSIMUM_MS) / 60000) * 60000;
  const wib = { in: tz("Asia/Jakarta") };
  return { min: format(min, "yyyy-MM-dd'T'HH:mm", wib), max: format(sekarang, "yyyy-MM-dd'T'HH:mm", wib) };
}
