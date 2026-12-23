import "server-only";
import { catatAktivitas } from "@/features/auth/log";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { InputBatas } from "../tipe";
import { simpanBatasTx, type HasilSimpanBatasTx } from "./batas-tx";
import { opsiTransaksiStok } from "@/features/stok/mutasi";

/**
 * Simpan massal batas minimum oleh owner dalam satu transaksi. Jumlah stok tidak berubah, jadi tidak lewat
 * `jalankanMutasi`; kunci baris stok_cabang tetap diambil di `simpanBatasTx`.
 * Event peringatan dikembalikan untuk dikirim route handler setelah commit.
 */
export async function simpanBatasMinimum(sesi: Sesi, input: InputBatas[]): Promise<HasilSimpanBatasTx> {
  const hasil = await db.$transaction((tx) => simpanBatasTx(tx, input), opsiTransaksiStok);
  if (hasil.hasil.jumlahDiubah > 0) {
    await catatAktivitas(sesi.uid, "batas_minimum_diubah", "stok_cabang", {
      jumlahProduk: hasil.hasil.jumlahDiubah,
      produkId: input.map((b) => b.produkId).join(","),
    });
  }
  return hasil;
}
