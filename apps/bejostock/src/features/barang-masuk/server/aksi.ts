import "server-only";
import { jalankanMutasi } from "@/features/stok/jalankan";
import { cabangAksi, pastikanCabang, type Sesi } from "@/lib/akses";
import type { InputBarangMasuk } from "../tipe";
import { simpanBarangMasukTx, type HasilSimpanTx } from "./simpan-tx";

/** Nilai tanggal setelah lolos Joi selalu Date; teks hanya ada di sisi form. */
function keTanggal(nilai: Date | string | null | undefined): Date | null {
  if (nilai === null || nilai === undefined) return null;
  return new Date(nilai);
}

/**
 * Simpan dokumen barang masuk. Admin selalu di cabangnya sendiri; bila admin tetap mengirim `cabangId`,
 * nilainya harus cabangnya (PRD 02: kirim cabang lain → 403).
 * Event dikembalikan untuk dikirim route handler setelah commit; siaran stok dipicu `jalankanMutasi`.
 */
export async function simpanBarangMasuk(sesi: Sesi, input: InputBarangMasuk): Promise<HasilSimpanTx> {
  if (input.cabangId !== undefined) pastikanCabang(sesi, input.cabangId);
  const cabangId = cabangAksi(sesi, input.cabangId);
  const tanggalTerima = keTanggal(input.tanggalTerima) ?? new Date();

  return jalankanMutasi((tx) =>
    simpanBarangMasukTx(tx, sesi, {
      cabangId,
      pemasok: input.pemasok,
      jenisPemasok: input.jenisPemasok,
      tanggalPesan: keTanggal(input.tanggalPesan),
      tanggalTerima,
      baris: input.baris,
    }),
  );
}
