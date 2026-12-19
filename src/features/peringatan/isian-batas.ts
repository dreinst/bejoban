import { galatIsianBatas } from "./skema";
import type { BarisBatasDto } from "./tipe";

/** Teks batas yang sedang diketik, per id produk. */
export type Isian = Record<number, string>;

/**
 * Produk yang isiannya tidak sah, menurut urutan daftar. Dihitung dari data terbaru, jadi isian milik produk yang
 * sudah hilang dari daftar (misalnya dinonaktifkan lewat realtime) tidak ikut mengunci tombol simpan.
 */
export function produkTidakSah(data: BarisBatasDto[], isian: Isian): number[] {
  return data.flatMap((b) => {
    const teks = isian[b.produkId];
    if (teks === undefined || galatIsianBatas(teks) === null) return [];
    return [b.produkId];
  });
}

/** Halaman yang masih ada: bila data berkurang, halaman di luar batas menjadi halaman terakhir. */
export function halamanTersedia(halaman: number, total: number, per: number): number {
  const terakhir = Math.max(1, Math.ceil(total / per));
  return Math.min(halaman, terakhir);
}

/** Halaman tempat satu produk berada, atau null bila produknya tidak ada di daftar. */
export function halamanProduk(daftar: BarisBatasDto[], produkId: number, per: number): number | null {
  const indeks = daftar.findIndex((b) => b.produkId === produkId);
  if (indeks === -1) return null;
  return Math.floor(indeks / per) + 1;
}
