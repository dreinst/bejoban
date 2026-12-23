import type { Prisma } from "@/generated/prisma/client";
import type { FilterCariKasir } from "../skema";
import type { ProdukKasir } from "../tipe";

/** Katalog awal menampilkan barang yang tersedia. Pencarian juga menemukan barang yang stoknya habis di cabang ini. */
export async function cariProdukKasir(db: Pick<Prisma.TransactionClient, "produk">, cabangId: number, filter: FilterCariKasir): Promise<ProdukKasir[]> {
  const kata = filter.q?.trim();
  const pada = filter.pada ? new Date(filter.pada) : undefined;
  const kebutuhan = new Map(filter.produkId?.map((id, i) => [id, filter.jumlah?.[i] ?? 1]));
  const produk = await db.produk.findMany({
    where: {
      aktif: true,
      kategori: { aktif: true },
      ...(filter.produkId ? { id: { in: filter.produkId } } : {}),
      AND: [{ OR: [
        {
          kategori: { tipe: "barang", pakaiStok: true },
          ...(!kata && !filter.produkId ? { stokCabang: { some: { cabangId, jumlah: { gt: 0 } } } } : {}),
        },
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
      stokCabang: {
        where: { OR: [{ cabangId }, { jumlah: { gt: 0 } }] },
        orderBy: { cabangId: "asc" },
        select: { cabangId: true, jumlah: true, cabang: { select: { nama: true } } },
      },
      batchStok: {
        where: { cabangId, sisa: { gt: 0 }, ...(pada ? { tanggalMasuk: { lte: pada } } : {}) },
        orderBy: [{ tanggalMasuk: "asc" }, { id: "asc" }],
        select: { sisa: true, hargaJual: true },
      },
    },
    orderBy: { kode: "asc" },
    take: 40,
  });
  return produk.map((p) => {
    const jasa = p.kategori.tipe === "jasa";
    const stokLokal = pada ? p.batchStok.reduce((n, b) => n + b.sisa, 0) : p.stokCabang.find((s) => s.cabangId === cabangId)?.jumlah ?? 0;
    const perluAlternatif = !jasa && stokLokal < (kebutuhan.get(p.id) ?? 1);
    return {
      id: p.id,
      kode: p.kode,
      nama: p.nama,
      merek: p.merek,
      ukuran: p.ukuran,
      tipe: p.kategori.tipe,
      stok: jasa ? null : stokLokal,
      stokCabangLain: perluAlternatif ? p.stokCabang
        .filter((s) => s.cabangId !== cabangId)
        .map((s) => ({ cabangId: s.cabangId, namaCabang: s.cabang.nama, jumlah: s.jumlah })) : [],
      hargaJasa: jasa ? p.hargaAcuan?.toString() ?? null : null,
      batch: jasa ? [] : p.batchStok.map((b) => ({ sisa: b.sisa, harga: b.hargaJual.toString() })),
    };
  });
}
