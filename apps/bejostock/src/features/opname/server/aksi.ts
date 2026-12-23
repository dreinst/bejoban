import "server-only";
import { jalankanMutasi } from "@/features/stok/jalankan";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type {
  HasilAksiOpname,
  HasilMuatProduk,
  HasilSimpanItem,
  InputKembalikan,
  InputMuatProduk,
  InputSimpanItem,
} from "../tipe";
import { buatOpnameTx, hapusItemTx, muatProdukTx, simpanItemTx } from "./draf-tx";
import { finalisasiOpnameTx } from "./finalisasi-tx";
import type { HasilTx } from "./opname-dasar";
import { kembalikanOpnameTx, kirimOpnameTx } from "./status-tx";

/**
 * Aksi area opname: satu transaksi per aksi, log ditulis di dalam transaksi, event dikirim route handler setelah commit.
 * Hanya finalisasi yang mengubah stok, jadi hanya itu yang lewat `jalankanMutasi` (memicu siaran stok:berubah).
 */

export async function buatOpname(sesi: Sesi): Promise<HasilTx<HasilAksiOpname>> {
  return db.$transaction((tx) => buatOpnameTx(tx, sesi));
}

export async function muatProduk(sesi: Sesi, id: number, input: InputMuatProduk): Promise<HasilMuatProduk> {
  return db.$transaction((tx) => muatProdukTx(tx, sesi, id, input));
}

export async function simpanItem(sesi: Sesi, id: number, input: InputSimpanItem): Promise<HasilSimpanItem> {
  return db.$transaction((tx) => simpanItemTx(tx, sesi, id, input));
}

export async function hapusItem(sesi: Sesi, id: number, produkId: number): Promise<void> {
  await db.$transaction((tx) => hapusItemTx(tx, sesi, id, produkId));
}

export async function kirimOpname(sesi: Sesi, id: number): Promise<HasilTx<HasilAksiOpname>> {
  return db.$transaction((tx) => kirimOpnameTx(tx, sesi, id));
}

export async function kembalikanOpname(sesi: Sesi, id: number, input: InputKembalikan): Promise<HasilTx<HasilAksiOpname>> {
  return db.$transaction((tx) => kembalikanOpnameTx(tx, sesi, id, input));
}

export async function finalisasiOpname(sesi: Sesi, id: number): Promise<HasilTx<HasilAksiOpname>> {
  // Opname bisa memuat ratusan produk dengan banyak selisih. Batas bawaan 5 detik membuat opname besar tidak pernah bisa
  // difinalisasi (tetap SUBMITTED), jadi aksi ini diberi 60 detik.
  return jalankanMutasi((tx) => finalisasiOpnameTx(tx, sesi, id), { timeout: 60_000 });
}
