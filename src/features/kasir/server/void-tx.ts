import { Prisma } from "@/generated/prisma/client";
import { catatUntukDitinjau } from "@/features/harga/server/tinjauan";
import { evaluasiPeringatan } from "@/features/peringatan/server/evaluasi";
import { kembalikanStokBatchAsal, type Pelaku, type Tx } from "@/features/stok/mutasi";
import { GalatApi } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";

export async function voidTransaksiTx(tx: Tx, pelaku: Pelaku, id: number, input: { alasan: string }) {
  const baris = await tx.$queryRaw<{ id: number; nomor: string; cabangId: number; status: "selesai" | "void"; total: Prisma.Decimal }[]>`
    SELECT id, nomor, cabang_id AS cabangId, status, total FROM transaksi
    WHERE id = ${id} AND (${pelaku.peran === "owner"} OR cabang_id = ${pelaku.cabangId ?? -1}) FOR UPDATE`;
  const nota = baris[0];
  if (!nota) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Nota tidak ditemukan.");
  if (nota.status === "void") return { hasil: { id, status: "void" as const, sudahVoid: true }, event: [] as EventRealtime[] };
  const alasan = input.alasan.trim();
  if (alasan.length < 3 || alasan.length > 120) throw new GalatApi(422, "VALIDASI", "Alasan pembatalan wajib 3–120 karakter.");
  const detail = await tx.detailTransaksi.findMany({ where: { transaksiId: id }, select: { produkId: true, batchId: true, jumlah: true } });
  const perProduk = new Map<number, { batchId: number; jumlah: number }[]>();
  for (const d of detail) {
    if (d.batchId === null) continue;
    const potongan = perProduk.get(d.produkId) ?? [];
    potongan.push({ batchId: d.batchId, jumlah: d.jumlah });
    perProduk.set(d.produkId, potongan);
  }
  const event: EventRealtime[] = [];
  for (const [produkId, potongan] of [...perProduk].sort(([a], [b]) => a - b)) {
    const { stokId } = await kembalikanStokBatchAsal(tx, pelaku, { produkId, cabangId: Number(nota.cabangId), potongan, refId: nota.nomor });
    event.push(...await evaluasiPeringatan(tx, stokId));
  }
  await tx.transaksi.update({ where: { id }, data: { status: "void", alasanVoid: alasan } });
  await tx.logAktivitas.create({ data: { penggunaId: pelaku.uid, aksi: "transaksi_dibatalkan", entitas: "transaksi", detail: { id, nomor: nota.nomor, alasan, total: nota.total.toString() } } });
  event.push(...await catatUntukDitinjau(tx, { jenis: "void", transaksiId: id, nilai: new Prisma.Decimal(nota.total.toString()), ringkasan: `Void ${nota.nomor}. ${alasan}` }));
  return { hasil: { id, status: "void" as const, sudahVoid: false }, event };
}
