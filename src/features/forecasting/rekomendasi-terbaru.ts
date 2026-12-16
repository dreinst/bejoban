import type { Prisma } from "@/generated/prisma/client";

// Ambil waktu satu pembaruan untuk seluruh cabang dahulu. Cabang yang dilewati
// layanan tidak boleh menampilkan rekomendasi lama saat disaring.
export async function rekomendasiTerbaru(db: Prisma.TransactionClient, modelId: number, cabangId: number | null) {
  const terakhir = await db.rekomendasiRestock.findFirst({
    where: { modelId }, orderBy: { dibuat: "desc" }, select: { dibuat: true },
  });
  if (!terakhir) return [];
  return db.rekomendasiRestock.findMany({
    where: { modelId, dibuat: terakhir.dibuat, ...(cabangId ? { cabangId } : {}) },
    include: {
      produk: { select: { nama: true, ukuran: true, kategori: { select: { nama: true } } } },
      cabang: { select: { nama: true } },
    },
  });
}
