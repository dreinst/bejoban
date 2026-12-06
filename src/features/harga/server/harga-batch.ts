import "server-only";
import { db } from "@/lib/db";
import type { StatusHargaBatch, StatusPengajuan } from "../tipe";

/**
 * Status harga batch (docs/prd/04-harga-dan-tinjauan.md "Fungsi untuk modul kasir"). Dipakai detail produk,
 * detail barang masuk, form ajukan harga, dan modul kasir. Jaga tanda tangan `statusHargaBatch` tetap stabil.
 */
export type StatusBatch = { status: StatusHargaBatch; hargaDiajukan?: string };

const STATUS_DARI_PENGAJUAN: Record<StatusPengajuan, StatusHargaBatch> = {
  menunggu: "menunggu",
  disetujui: "berlaku",
  ditolak: "ditolak",
};

/**
 * Status harga banyak batch sekaligus (satu query). Pengajuan yang masih menunggu selalu menang;
 * selain itu status mengikuti pengajuan terakhir. Tanpa pengajuan → "berlaku".
 */
export async function statusHargaBanyakBatch(batchId: number[]): Promise<Map<number, StatusBatch>> {
  const hasil = new Map<number, StatusBatch>();
  if (batchId.length === 0) return hasil;

  const pengajuan = await db.pengajuanHarga.findMany({
    where: { batchId: { in: batchId }, tipe: { in: ["restock", "ubah_batch"] } },
    select: { batchId: true, status: true, hargaBaru: true },
    orderBy: [{ dibuat: "desc" }, { id: "desc" }],
  });
  for (const p of pengajuan) {
    if (p.batchId === null) continue;
    if (p.status === "menunggu") {
      hasil.set(p.batchId, { status: "menunggu", hargaDiajukan: p.hargaBaru.toString() });
      continue;
    }
    if (!hasil.has(p.batchId)) hasil.set(p.batchId, { status: STATUS_DARI_PENGAJUAN[p.status] });
  }
  return hasil;
}

/** Harga jual batch tetap yang lama selama "menunggu" atau "ditolak"; kasir memakai `batch_stok.hargaJual`. */
export async function statusHargaBatch(batchId: number): Promise<StatusBatch> {
  const status = await statusHargaBanyakBatch([batchId]);
  return status.get(batchId) ?? { status: "berlaku" };
}
