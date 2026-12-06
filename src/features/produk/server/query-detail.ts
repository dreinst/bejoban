import "server-only";
import type { Peran } from "@/lib/akses";
import { db } from "@/lib/db";
import { statusHargaBanyakBatch } from "@/features/harga/server/harga-batch";
import type { BatchDto, DetailProdukDto } from "../tipe";
import { ambilDaftarCabang, keProdukDto, pilihProduk, satuanProduk } from "./query";
import { tidakDitemukan } from "./umum";

async function batchAktif(produkId: number, peran: Peran): Promise<BatchDto[]> {
  const baris = await db.batchStok.findMany({
    where: { produkId, sisa: { gt: 0 } },
    select: {
      id: true,
      cabangId: true,
      tanggalMasuk: true,
      jumlahAwal: true,
      sisa: true,
      hargaBeli: true,
      hargaJual: true,
      sumber: true,
    },
    orderBy: [{ cabangId: "asc" }, { tanggalMasuk: "asc" }],
  });
  const status = await statusHargaBanyakBatch(baris.map((b) => b.id));

  return baris.map((b) => {
    const harga = status.get(b.id) ?? { status: "berlaku" };
    const dto: BatchDto = {
      id: b.id,
      cabangId: b.cabangId,
      tanggalMasuk: b.tanggalMasuk.toISOString(),
      jumlahAwal: b.jumlahAwal,
      sisa: b.sisa,
      hargaBeli: b.hargaBeli.toString(),
      hargaJual: b.hargaJual.toString(),
      sumber: b.sumber,
      statusHarga: harga.status,
      hargaDiajukan: harga.hargaDiajukan,
    };
    // Margin hanya untuk owner: field-nya tidak ada sama sekali di respons admin.
    if (peran === "owner") dto.margin = b.hargaJual.minus(b.hargaBeli).toString();
    return dto;
  });
}

export async function detailProduk(produkId: number, peran: Peran): Promise<DetailProdukDto> {
  const [produk, cabang] = await Promise.all([
    db.produk.findUnique({ where: { id: produkId }, select: pilihProduk }),
    ambilDaftarCabang(),
  ]);
  if (!produk) throw tidakDitemukan("Produk");
  const [satuan, batch] = await Promise.all([satuanProduk(produkId), batchAktif(produkId, peran)]);
  return { ...keProdukDto(produk, cabang), satuan, batch };
}
