import type { BatchHargaKasir, ProdukKasir } from "./tipe";

export function hitungItemKasir(produk: Pick<ProdukKasir, "tipe" | "hargaJasa" | "batch">, jumlah: number): string | null {
  if (!Number.isInteger(jumlah) || jumlah < 1) return null;
  if (produk.tipe === "barang") return hitungPerkiraan(produk.batch, jumlah);
  if (!produk.hargaJasa || !/^[1-9]\d{0,11}$/.test(produk.hargaJasa)) return null;
  return (BigInt(produk.hargaJasa) * BigInt(jumlah)).toString();
}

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
