import "server-only";
import { db } from "@/lib/db";
import { opsiTransaksiStok, type Tx } from "./mutasi";
import { periksaStokSekarang } from "./siaran";

/**
 * Jalankan perubahan stok dalam satu transaksi database, lalu siarkan ke layar lain sesudah tersimpan.
 * Contoh di aksi kasir:
 *   const sesi = await wajibAksi((s) => bolehUbahStokCabang(s, cabangId));
 *   await jalankanMutasi((tx) => kurangiStokFifo(tx, sesi, { produkId, cabangId, jumlah, tipe: "jual", refId: nomor }));
 */
export async function jalankanMutasi<T>(fn: (tx: Tx) => Promise<T>, opsi?: { timeout?: number }): Promise<T> {
  // Bawaan Prisma 5 detik. Hanya aksi yang memang bisa menyentuh ratusan baris (finalisasi opname) yang memperpanjang.
  const hasil = await db.$transaction(fn, { ...opsiTransaksiStok, ...opsi });
  periksaStokSekarang();
  return hasil;
}
