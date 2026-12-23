import "server-only";
import { jalankanMutasi } from "@/features/stok/jalankan";
import { db } from "@/lib/db";
import { cabangAksi, pastikanCabang, type Sesi } from "@/lib/akses";
import type { InputTransaksi } from "../tipe";
import { simpanTransaksiTx } from "./simpan-tx";
import { hasilSebelumnya } from "./hasil-sebelumnya";
import { voidTransaksiTx } from "./void-tx";
import { GalatApi } from "@/lib/api";

export async function batalkanTransaksi(sesi: Sesi, id: number, input: { alasan: string }) {
  return jalankanMutasi((tx) => voidTransaksiTx(tx, sesi, id, input));
}

export async function simpanTransaksi(sesi: Sesi, input: InputTransaksi) {
  if (input.cabangId !== undefined) pastikanCabang(sesi, input.cabangId);
  const cabangId = cabangAksi(sesi, input.cabangId);
  const sebelumnya = await hasilSebelumnya(db, sesi, cabangId, input);
  if (sebelumnya) return { hasil: sebelumnya, event: [] };
  try {
    return await jalankanMutasi((tx) => simpanTransaksiTx(tx, sesi, cabangId, input));
  } catch (e) {
    // Kiriman paralel dengan UUID sama: transaksi pertama sudah commit, jadi kembalikan nota yang sama.
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      const hasil = await hasilSebelumnya(db, sesi, cabangId, input);
      if (hasil) return { hasil, event: [] };
      if (input.susulan && await db.transaksi.findUnique({ where: { cabangId_nomorManual: { cabangId, nomorManual: input.susulan.nomorManual.trim().toUpperCase() } }, select: { id: true } })) {
        throw new GalatApi(409, "KONFLIK", "Nomor nota manual ini sudah dicatat di cabang tersebut. Buka riwayat transaksi untuk memeriksanya.");
      }
    }
    throw e;
  }
}
