import "server-only";
import { jalankanMutasi } from "@/features/stok/jalankan";
import { db } from "@/lib/db";
import { GalatApi } from "@/lib/api";
import { cabangAksi, pastikanCabang, type Sesi } from "@/lib/akses";
import type { HasilTransaksi, InputTransaksi } from "../tipe";
import { simpanTransaksiTx } from "./simpan-tx";

async function hasilSebelumnya(sesi: Sesi, cabangId: number, input: InputTransaksi): Promise<HasilTransaksi | null> {
  const ada = await db.transaksi.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: {
      id: true,
      nomor: true,
      cabangId: true,
      penggunaId: true,
      metodeBayar: true,
      status: true,
      total: true,
      detail: { select: { produkId: true, jumlah: true, produk: { select: { kategori: { select: { tipe: true } } } } } },
    },
  });
  if (!ada) return null;
  const jumlahPerProduk = new Map<number, number>();
  for (const b of ada.detail) jumlahPerProduk.set(b.produkId, (jumlahPerProduk.get(b.produkId) ?? 0) + b.jumlah);
  const sama =
    ada.penggunaId === sesi.uid &&
    ada.cabangId === cabangId &&
    ada.metodeBayar === input.metodeBayar &&
    ada.total.equals(input.perkiraanTotal) &&
    ada.status === "selesai" &&
    jumlahPerProduk.size === input.baris.length &&
    input.baris.every((b) => jumlahPerProduk.get(b.produkId) === b.jumlah);
  if (!sama) throw new GalatApi(409, "KONFLIK", "Kunci transaksi ini sudah dipakai untuk isian berbeda.");
  return {
    id: ada.id, nomor: ada.nomor, total: ada.total.toString(),
    jumlahBarang: ada.detail.filter((b) => b.produk.kategori.tipe === "barang").reduce((n, b) => n + b.jumlah, 0),
    jumlahJasa: ada.detail.filter((b) => b.produk.kategori.tipe === "jasa").reduce((n, b) => n + b.jumlah, 0),
  };
}

export async function simpanTransaksi(sesi: Sesi, input: InputTransaksi) {
  if (input.cabangId !== undefined) pastikanCabang(sesi, input.cabangId);
  const cabangId = cabangAksi(sesi, input.cabangId);
  const sebelumnya = await hasilSebelumnya(sesi, cabangId, input);
  if (sebelumnya) return { hasil: sebelumnya, event: [] };
  try {
    return await jalankanMutasi((tx) => simpanTransaksiTx(tx, sesi, cabangId, input));
  } catch (e) {
    // Kiriman paralel dengan UUID sama: transaksi pertama sudah commit, jadi kembalikan nota yang sama.
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      const hasil = await hasilSebelumnya(sesi, cabangId, input);
      if (hasil) return { hasil, event: [] };
    }
    throw e;
  }
}
