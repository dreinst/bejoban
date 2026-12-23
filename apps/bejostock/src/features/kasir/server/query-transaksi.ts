import type { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import type { FilterTransaksi } from "../skema";

type Tx = Prisma.TransactionClient;
const PER_HALAMAN = 20;

export function cabangSaringan(sesi: Sesi, diminta?: number): number | undefined {
  if (sesi.peran === "owner") return diminta;
  if (sesi.cabangId === null || (diminta !== undefined && diminta !== sesi.cabangId)) {
    throw new GalatApi(403, "DITOLAK", "Kamu hanya bisa melihat transaksi cabangmu sendiri.");
  }
  return sesi.cabangId;
}

export async function daftarTransaksi(tx: Tx, sesi: Sesi, filter: FilterTransaksi) {
  const where: Prisma.TransaksiWhereInput = {
    cabangId: cabangSaringan(sesi, filter.cabangId),
    ...(filter.q ? { OR: [{ nomor: { contains: filter.q } }, { nomorManual: { contains: filter.q } }] } : {}),
  };
  const total = await tx.transaksi.count({ where });
  const halaman = Math.min(filter.halaman, Math.max(1, Math.ceil(total / PER_HALAMAN)));
  const baris = await tx.transaksi.findMany({
    where, orderBy: [{ waktuTransaksi: "desc" }, { id: "desc" }],
    take: PER_HALAMAN, skip: (halaman - 1) * PER_HALAMAN,
    select: {
      id: true, nomor: true, nomorManual: true, waktuTransaksi: true, total: true, status: true, metodeBayar: true,
      cabang: { select: { nama: true } },
    },
  });
  return {
    data: baris.map((r) => ({ ...r, waktuTransaksi: r.waktuTransaksi.toISOString(), total: r.total.toString() })),
    meta: { halaman, per: PER_HALAMAN, total },
  };
}

export async function detailTransaksi(tx: Tx, sesi: Sesi, id: number) {
  const nota = await tx.transaksi.findFirst({
    where: { id, cabangId: cabangSaringan(sesi) },
    select: {
      id: true, nomor: true, waktuTransaksi: true, total: true, status: true, metodeBayar: true, alasanVoid: true,
      nomorManual: true, alasanSusulan: true, dicatatPada: true,
      cabang: { select: { nama: true } }, pengguna: { select: { username: true, nama: true } },
      detail: {
        orderBy: { id: "asc" },
        select: {
          id: true, batchId: true, jumlah: true, hargaSatuan: true, diskon: true, subtotal: true,
          produk: { select: { kode: true, nama: true, kategori: { select: { tipe: true } } } },
        },
      },
    },
  });
  if (!nota) return null;
  const diskon = nota.detail.reduce((n, d) => n + BigInt(d.diskon.toString()), BigInt(0));
  return {
    ...nota, waktuTransaksi: nota.waktuTransaksi.toISOString(), total: nota.total.toString(),
    dicatatPada: nota.dicatatPada?.toISOString() ?? null,
    diskon: diskon.toString(), subtotal: (BigInt(nota.total.toString()) + diskon).toString(),
    detail: nota.detail.map((r) => ({ ...r, hargaSatuan: r.hargaSatuan.toString(), diskon: r.diskon.toString(), subtotal: r.subtotal.toString() })),
  };
}
