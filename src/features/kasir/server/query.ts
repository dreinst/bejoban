import "server-only";
import { db } from "@/lib/db";
import type { ProdukKasir } from "../tipe";

/** Hanya barang aktif yang punya stok di cabang transaksi. Pencarian membatasi hasil agar kasir tetap cepat. */
export async function cariProdukKasir(cabangId: number, q = ""): Promise<ProdukKasir[]> {
  const kata = q.trim();
  const produk = await db.produk.findMany({
    where: {
      aktif: true,
      kategori: { aktif: true, tipe: "barang" },
      stokCabang: { some: { cabangId, jumlah: { gt: 0 } } },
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
      stokCabang: { where: { cabangId }, select: { jumlah: true } },
      batchStok: {
        where: { cabangId, sisa: { gt: 0 } },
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
    stok: p.stokCabang[0]?.jumlah ?? 0,
    batch: p.batchStok.map((b) => ({ sisa: b.sisa, harga: b.hargaJual.toString() })),
  }));
}
