/**
 * Fungsi murni koreksi stok opname (docs/prd/05-stok-opname.md bagian "Fungsi murni"). Tanpa database.
 * Dites di tests/opname.test.ts.
 */
import { pecahFifo } from "@/features/stok/fifo";

export type BatchAlokasi = { id: number; sisa: number; tanggalMasuk: Date };
export type Alokasi = { batchId: number; kurang: number };
export type BarisPeriksa = { produkId: number; selisih: number; alasanSelisih: string | null };

export function hitungSelisih(stokFisik: number, stokSistem: number): number {
  return stokFisik - stokSistem;
}

/**
 * Pengurangan per batch, mulai batch tertua. Membungkus `pecahFifo` milik Andrew supaya urutan FIFO opname sama
 * persis dengan kasir. Melempar GalatStok bila total sisa kurang dari jumlah.
 */
export function alokasiPengurangan(batch: BatchAlokasi[], jumlah: number): Alokasi[] {
  if (jumlah === 0) return [];
  // Harga tidak dipakai di opname; pecahFifo membutuhkannya hanya untuk baris detail_transaksi kasir.
  const batchFifo = batch.map((b) => ({ ...b, hargaJual: 0 }));
  return pecahFifo(batchFifo, jumlah).map((p) => ({ batchId: p.batchId, kurang: p.jumlah }));
}

/** Produk yang selisihnya bukan 0 tetapi belum diberi alasan. Kosong berarti opname boleh dikirim. */
export function periksaBarisKirim(baris: BarisPeriksa[]): number[] {
  return baris.filter((b) => b.selisih !== 0 && !b.alasanSelisih).map((b) => b.produkId);
}
