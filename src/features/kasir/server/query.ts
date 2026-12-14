import "server-only";
import { db } from "@/lib/db";
import type { ProdukKasir } from "../tipe";

/** Barang perlu stok di cabang transaksi; jasa aktif tersedia tanpa stok. */
export async function cariProdukKasir(cabangId: number, q = "", pada?: Date): Promise<ProdukKasir[]> {
  const kata = q.trim();
  const produk = await db.produk.findMany({
    where: {
      aktif: true,
      kategori: { aktif: true },
      AND: [{ OR: [
        { kategori: { tipe: "barang", pakaiStok: true }, stokCabang: { some: { cabangId, jumlah: { gt: 0 } } } },
        { kategori: { tipe: "jasa", pakaiStok: false } },
      ] }],
      ...(kata
        ? {
            OR: [
              { kode: { contains: kata } },
              { nama: { contains: kata } },
              { merek: { contains: kata } },
              { ukuran: { contains: kata } },
              { barcode: { contains: kata } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      kode: true,
      nama: true,
      merek: true,
      ukuran: true,
      hargaAcuan: true,
      kategori: { select: { tipe: true } },
      stokCabang: { where: { cabangId }, select: { jumlah: true } },
      batchStok: {
        where: { cabangId, sisa: { gt: 0 }, ...(pada ? { tanggalMasuk: { lte: pada } } : {}) },
        orderBy: [{ tanggalMasuk: "asc" }, { id: "asc" }],
        select: { sisa: true, hargaJual: true },
      },
    },
    orderBy: { kode: "asc" },
    take: 40,
  });
  return produk.map((p) => ({
    id: p.id,
    kode: p.kode,
    nama: p.nama,
    merek: p.merek,
    ukuran: p.ukuran,
    tipe: p.kategori.tipe,
    stok: p.kategori.tipe === "jasa" ? null : pada ? p.batchStok.reduce((n, b) => n + b.sisa, 0) : p.stokCabang[0]?.jumlah ?? 0,
    hargaJasa: p.kategori.tipe === "jasa" ? p.hargaAcuan?.toString() ?? null : null,
    batch: p.kategori.tipe === "jasa" ? [] : p.batchStok.map((b) => ({ sisa: b.sisa, harga: b.hargaJual.toString() })),
  }));
}
