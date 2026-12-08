import "server-only";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type {
  HasilAjukanHarga,
  HasilKeputusan,
  HasilTandaiTinjauan,
  InputAjukanHarga,
  InputKeputusan,
  InputTandaiTinjauan,
  Keputusan,
} from "../tipe";
import { ajukanHargaTx, putuskanPengajuanTx, type HasilTx } from "./pengajuan-tx";
import { tandaiTinjauanTx } from "./tinjauan";

/** Aksi area harga: satu transaksi per aksi; log ditulis di dalam transaksi, event dikirim route handler setelah commit. */

export async function ajukanHarga(sesi: Sesi, input: InputAjukanHarga): Promise<HasilTx<HasilAjukanHarga>> {
  return db.$transaction((tx) => ajukanHargaTx(tx, sesi, input));
}

export async function putuskanPengajuan(
  sesi: Sesi,
  id: number,
  keputusan: Keputusan,
  input: InputKeputusan,
): Promise<HasilTx<HasilKeputusan>> {
  return db.$transaction((tx) => putuskanPengajuanTx(tx, sesi, id, keputusan, input));
}

export async function tandaiTinjauan(sesi: Sesi, id: number, input: InputTandaiTinjauan): Promise<HasilTandaiTinjauan> {
  return db.$transaction((tx) => tandaiTinjauanTx(tx, sesi, id, input));
}
