import type { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import type { HasilTransaksi, InputTransaksi } from "../tipe";
import { sidikPermintaan } from "./permintaan";

export async function hasilSebelumnya(tx: Prisma.TransactionClient, sesi: Sesi, cabangId: number, input: InputTransaksi): Promise<HasilTransaksi | null> {
  const ada = await tx.transaksi.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: {
      id: true, nomor: true, cabangId: true, penggunaId: true, metodeBayar: true, status: true, total: true,
      detail: { select: { produkId: true, jumlah: true, diskon: true, produk: { select: { kategori: { select: { tipe: true } } } } } },
    },
  });
  if (!ada) return null;
  const jumlahPerProduk = new Map<number, number>();
  for (const b of ada.detail) jumlahPerProduk.set(b.produkId, (jumlahPerProduk.get(b.produkId) ?? 0) + b.jumlah);
  const sama = ada.penggunaId === sesi.uid && ada.cabangId === cabangId && ada.metodeBayar === input.metodeBayar &&
    ada.total.equals(input.perkiraanTotal) && ada.status === "selesai" && jumlahPerProduk.size === input.baris.length &&
    input.baris.every((b) => jumlahPerProduk.get(b.produkId) === b.jumlah);
  if (!sama) throw new GalatApi(409, "KONFLIK", "Kunci transaksi ini sudah dipakai untuk isian berbeda atau nota dibatalkan.");
  const log = await tx.logAktivitas.findFirst({
    where: { penggunaId: sesi.uid, aksi: "transaksi_dibuat", entitas: "transaksi", detail: { path: "$.id", equals: ada.id } },
    select: { detail: true },
  });
  const data = log?.detail;
  const sidik = data && typeof data === "object" && !Array.isArray(data) ? data.sidikInput : null;
  // Nota lama belum menyimpan sidik permintaan dan saat itu belum mendukung diskon.
  if ((typeof sidik === "string" && sidik !== sidikPermintaan(cabangId, input)) || (typeof sidik !== "string" && (input.diskon !== undefined || input.susulan !== undefined))) {
    throw new GalatApi(409, "KONFLIK", "Kunci transaksi ini sudah dipakai untuk isian berbeda.");
  }
  const diskon = ada.detail.reduce((n, b) => n + BigInt(b.diskon.toString()), BigInt(0));
  return {
    id: ada.id, nomor: ada.nomor, total: ada.total.toString(), diskon: diskon.toString(), subtotal: (BigInt(ada.total.toString()) + diskon).toString(),
    jumlahBarang: ada.detail.filter((b) => b.produk.kategori.tipe === "barang").reduce((n, b) => n + b.jumlah, 0),
    jumlahJasa: ada.detail.filter((b) => b.produk.kategori.tipe === "jasa").reduce((n, b) => n + b.jumlah, 0),
  };
}
