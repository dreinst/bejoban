/**
 * Antrean tinjauan owner (docs/prd/04-harga-dan-tinjauan.md Bagian B).
 *
 * `catatUntukDitinjau` dipanggil modul kasir dan transfer DI DALAM transaksinya; jaga tanda tangannya tetap stabil.
 * Sengaja tanpa "server-only" supaya bisa dipakai modul lain dan diuji dengan node:test.
 */
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { HasilTandaiTinjauan, InputTandaiTinjauan, JenisTinjauan, PelakuHarga } from "../tipe";

type Tx = Prisma.TransactionClient;

export const PANJANG_RINGKASAN_MAKS = 200;

export type InputTinjauan = {
  jenis: JenisTinjauan;
  transaksiId?: number;
  transferId?: number;
  nilai?: Prisma.Decimal | number;
  ringkasan: string;
};

/** Satu transaksi (atau satu transfer) hanya punya satu tinjauan per jenis. */
async function sudahDicatat(tx: Tx, input: InputTinjauan): Promise<boolean> {
  if (input.transaksiId === undefined && input.transferId === undefined) return false;
  const ada = await tx.tinjauanTransaksi.findFirst({
    where: { jenis: input.jenis, transaksiId: input.transaksiId ?? null, transferId: input.transferId ?? null },
    select: { id: true },
  });
  return ada !== null;
}

function apakahDuplikat(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

/**
 * Catat pengecualian kasir atau transfer untuk ditinjau owner. Duplikat diabaikan tanpa error dan tanpa event.
 * Ringkasan dibuat pemanggil; lebih dari 200 karakter adalah kesalahan pemanggil, jadi dilempar, bukan dipotong.
 */
export async function catatUntukDitinjau(tx: Tx, input: InputTinjauan): Promise<EventRealtime[]> {
  const ringkasan = input.ringkasan.trim();
  if (ringkasan === "" || ringkasan.length > PANJANG_RINGKASAN_MAKS) {
    throw new GalatApi(422, "VALIDASI", `Ringkasan tinjauan wajib diisi, maksimal ${PANJANG_RINGKASAN_MAKS} karakter.`);
  }
  if (await sudahDicatat(tx, input)) return [];

  try {
    const tinjauan = await tx.tinjauanTransaksi.create({
      data: {
        jenis: input.jenis,
        transaksiId: input.transaksiId ?? null,
        transferId: input.transferId ?? null,
        nilai: input.nilai ?? null,
        ringkasan,
      },
      select: { id: true },
    });
    return [{ ruang: "owner", nama: "tinjauan:baru", data: { id: tinjauan.id, jenis: input.jenis, ringkasan } }];
  } catch (e) {
    // Dua permintaan bersamaan untuk transaksi yang sama: indeks unik menolak yang kedua. MySQL hanya membatalkan
    // pernyataan itu, bukan transaksinya, jadi transaksi pemanggil tetap bisa lanjut.
    if (apakahDuplikat(e)) return [];
    throw e;
  }
}

/** Owner menandai Ditinjau atau Ditandai. Boleh diubah lagi; transaksi, stok, dan total tidak disentuh. */
export async function tandaiTinjauanTx(
  tx: Tx,
  owner: PelakuHarga,
  id: number,
  input: InputTandaiTinjauan,
): Promise<HasilTandaiTinjauan> {
  const ada = await tx.tinjauanTransaksi.findUnique({ where: { id }, select: { id: true } });
  if (!ada) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Tinjauan tidak ditemukan.");

  const catatan = input.catatan?.trim() || null;
  await tx.tinjauanTransaksi.update({
    where: { id },
    data: { status: input.status, catatan, peninjauId: owner.uid, ditinjau: new Date() },
  });
  await tx.logAktivitas.create({
    data: { penggunaId: owner.uid, aksi: "tinjauan_ditandai", entitas: "tinjauan_transaksi", detail: { id, status: input.status } },
  });
  return { id, status: input.status };
}
