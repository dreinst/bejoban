import type { Prisma, PrismaClient, StatusRekomendasi } from "@/generated/prisma/client";

// Ambil waktu satu pembaruan untuk seluruh cabang dahulu. Cabang yang dilewati
// layanan tidak boleh menampilkan rekomendasi lama saat disaring.
async function setTerbaru(db: Prisma.TransactionClient, modelId: number) {
  const terakhir = await db.rekomendasiRestock.findFirst({
    where: { modelId }, orderBy: { dibuat: "desc" }, select: { dibuat: true },
  });
  return terakhir && { modelId, dibuat: terakhir.dibuat };
}

export async function rekomendasiTerbaru(db: Prisma.TransactionClient, modelId: number, cabangId: number | null) {
  const terbaru = await setTerbaru(db, modelId);
  if (!terbaru) return [];
  return db.rekomendasiRestock.findMany({
    where: { ...terbaru, ...(cabangId ? { cabangId } : {}) },
    include: {
      produk: { select: { nama: true, ukuran: true, kategori: { select: { nama: true } } } },
      cabang: { select: { nama: true } },
    },
  });
}

export async function ringkasanRestockTerbaru(db: Prisma.TransactionClient) {
  const terakhir = await db.rekomendasiRestock.findFirst({
    where: { modelId: { not: null } },
    orderBy: { id: "desc" },
    select: { model: { select: { id: true, contoh: true } } },
  });
  if (!terakhir?.model) return null;
  const terbaru = await setTerbaru(db, terakhir.model.id);
  if (!terbaru) return null;

  const where: Prisma.RekomendasiRestockWhereInput = {
    ...terbaru, saranJumlah: { gt: 0 }, status: { in: ["baru", "diketahui"] },
  };
  const [saran, total] = await Promise.all([
    db.rekomendasiRestock.findMany({
      where,
      orderBy: [{ saranTanggal: "asc" }, { id: "asc" }],
      take: 3,
      select: {
        id: true, saranJumlah: true, saranTanggal: true,
        produk: { select: { kode: true, nama: true } }, cabang: { select: { nama: true } },
      },
    }),
    db.rekomendasiRestock.count({ where }),
  ]);
  return { contoh: terakhir.model.contoh, dibuat: terbaru.dibuat, saran, jumlahLainnya: total - saran.length };
}

export async function ubahStatusTerbaru(db: PrismaClient, id: number, status: StatusRekomendasi) {
  return db.$transaction(async (tx) => {
    // Pilih model seperti di ambilForecasting. Kunci ujung indeks ID agar set baru
    // tidak bisa disisipkan di antara pemeriksaan dan perubahan status.
    const [aktif] = await tx.$queryRaw<{ modelId: number }[]>`
      SELECT model_id AS modelId FROM rekomendasi_restock
      WHERE model_id IS NOT NULL ORDER BY id DESC LIMIT 1 FOR UPDATE`;
    if (!aktif) return null;
    const terbaru = await setTerbaru(tx, aktif.modelId);
    if (!terbaru) return null;
    const lama = await tx.rekomendasiRestock.findUnique({
      where: { id, ...terbaru }, select: { status: true },
    });
    if (!lama) return null;
    await tx.rekomendasiRestock.update({ where: { id }, data: { status, diperbarui: new Date() } });
    return lama;
  }, { isolationLevel: "RepeatableRead" });
}
