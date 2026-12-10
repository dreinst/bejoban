import type { BatchHargaKasir } from "./tipe";

/** Perkiraan di keranjang. Server tetap menghitung ulang setelah mengunci stok saat transaksi disimpan. */
export function hitungPerkiraan(batch: BatchHargaKasir[], jumlah: number): string | null {
  if (!Number.isInteger(jumlah) || jumlah < 1) return null;
  let tersisa = jumlah;
  let total = BigInt(0);
  for (const b of batch) {
    const ambil = Math.min(tersisa, b.sisa);
    if (ambil > 0) total += BigInt(b.harga) * BigInt(ambil);
    tersisa -= ambil;
    if (tersisa === 0) return total.toString();
  }
  return null;
}
