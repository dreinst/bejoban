/**
 * Perhitungan murni untuk perbandingan harga (docs/prd/04-harga-dan-tinjauan.md). Dipakai server untuk respons
 * detail dan klien untuk pratinjau selisih di form ajukan. Harga di bawah Number.MAX_SAFE_INTEGER, jadi number cukup.
 */

const SATU_DESIMAL = 10;
const PERSEN = 100;

/**
 * Bulatkan ke satu angka di belakang koma, setengah menjauhi nol: 14,25 → 14,3 dan −14,25 → −14,3.
 * `Math.round` saja membulatkan setengah ke arah plus, sehingga margin negatif (cuci gudang) −14,25 menjadi −14,2.
 */
export function bulatSatuDesimal(nilai: number): number {
  const satuan = Math.round(Math.abs(nilai) * SATU_DESIMAL);
  // Tanpa ini −0,04 menjadi −0 dan tampil "−0%".
  if (satuan === 0) return 0;
  const tanda = nilai < 0 ? -1 : 1;
  return (tanda * satuan) / SATU_DESIMAL;
}

/**
 * pembilang ÷ penyebut × 100, satu desimal, setengah menjauhi nol. Rupiah bulat dikali 1.000 dulu lalu dibagi sekali,
 * supaya hasil yang tepat di tengah (57 ÷ 400 = 14,25%) tidak bergeser oleh galat pecahan biner seperti pada
 * (57 / 400) × 100 = 14,249999… yang terbulatkan ke 14,2.
 */
function persenSatuDesimal(pembilang: number, penyebut: number): number {
  const satuan = Math.round(Math.abs(pembilang * PERSEN * SATU_DESIMAL) / Math.abs(penyebut));
  if (satuan === 0) return 0;
  const tanda = Math.sign(pembilang) * Math.sign(penyebut);
  return (tanda * satuan) / SATU_DESIMAL;
}

export type Selisih = { selisih: number; selisihPersen: number };

/** Selisih harga baru terhadap harga lama, persen terhadap harga lama. Harga lama 0 → persen 0. */
export function hitungSelisih(hargaLama: number, hargaBaru: number): Selisih {
  const selisih = hargaBaru - hargaLama;
  if (hargaLama <= 0) return { selisih, selisihPersen: 0 };
  return { selisih, selisihPersen: persenSatuDesimal(selisih, hargaLama) };
}

/**
 * Margin terhadap harga jual: (jual − beli) ÷ jual × 100, satu desimal. 900.000 / 1.050.000 → 14,3.
 * Harga jual 0 tidak punya margin yang bermakna → null.
 */
export function hitungMarginPersen(hargaJual: number, hargaBeli: number): number | null {
  if (hargaJual <= 0) return null;
  return persenSatuDesimal(hargaJual - hargaBeli, hargaJual);
}
