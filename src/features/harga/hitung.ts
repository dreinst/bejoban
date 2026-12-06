/**
 * Perhitungan murni untuk perbandingan harga (docs/prd/04-harga-dan-tinjauan.md). Dipakai server untuk respons
 * detail dan klien untuk pratinjau selisih di form ajukan. Harga di bawah Number.MAX_SAFE_INTEGER, jadi number cukup.
 */

const SATU_DESIMAL = 10;
const PERSEN = 100;

/** Bulatkan ke satu angka di belakang koma: 14.2857 → 14.3. */
export function bulatSatuDesimal(nilai: number): number {
  return Math.round(nilai * SATU_DESIMAL) / SATU_DESIMAL;
}

export type Selisih = { selisih: number; selisihPersen: number };

/** Selisih harga baru terhadap harga lama, persen terhadap harga lama. Harga lama 0 → persen 0. */
export function hitungSelisih(hargaLama: number, hargaBaru: number): Selisih {
  const selisih = hargaBaru - hargaLama;
  if (hargaLama <= 0) return { selisih, selisihPersen: 0 };
  return { selisih, selisihPersen: bulatSatuDesimal((selisih / hargaLama) * PERSEN) };
}

/**
 * Margin terhadap harga jual: (jual − beli) ÷ jual × 100, satu desimal. 900.000 / 1.050.000 → 14,3.
 * Harga jual 0 tidak punya margin yang bermakna → null.
 */
export function hitungMarginPersen(hargaJual: number, hargaBeli: number): number | null {
  if (hargaJual <= 0) return null;
  return bulatSatuDesimal(((hargaJual - hargaBeli) / hargaJual) * PERSEN);
}
