/**
 * Inti pembuatan produk di dalam transaksi pemanggil. Dipakai aksi buatProduk (API) dan skrip impor
 * (prisma/impor-kasir-pintar.ts), jadi sengaja tanpa "server-only" dan tanpa koneksi database sendiri.
 */
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import { NAMA_SATUAN_DASAR } from "./satuan";

type Tx = Prisma.TransactionClient;

export type DataProdukBaru = {
  kode: string;
  nama: string;
  kategoriId: number;
  tipeKategori: "barang" | "jasa";
  merek: string | null;
  ukuran: string | null;
  barcode: string | null;
  hargaAcuan: number;
  batasMinimum: number;
};

export type ProdukTersimpan = { id: number; kode: string; nama: string };

/** Produk barang mendapat satuan pcs dan baris stok 0 di setiap cabang. Jumlah stok tidak berubah, jadi tanpa buku stok. */
async function siapkanStokBarang(tx: Tx, produkId: number, batasMinimum: number): Promise<void> {
  const pcs = await tx.satuan.findUnique({ where: { nama: NAMA_SATUAN_DASAR }, select: { id: true } });
  if (!pcs) throw new GalatApi(500, "GALAT", "Satuan pcs belum ada. Jalankan seed database.");
  await tx.produkSatuan.create({ data: { produkId, satuanId: pcs.id, isi: 1 } });

  const cabang = await tx.cabang.findMany({ select: { id: true } });
  await tx.stokCabang.createMany({
    data: cabang.map((c) => ({ produkId, cabangId: c.id, jumlah: 0, batasMinimum })),
  });
}

export async function simpanProdukBaru(tx: Tx, penggunaId: number, data: DataProdukBaru): Promise<ProdukTersimpan> {
  const produk = await tx.produk.create({
    data: {
      kode: data.kode,
      nama: data.nama,
      kategoriId: data.kategoriId,
      merek: data.merek,
      ukuran: data.ukuran,
      barcode: data.barcode,
      hargaAcuan: data.hargaAcuan,
    },
    select: { id: true, kode: true, nama: true },
  });
  if (data.tipeKategori === "barang") await siapkanStokBarang(tx, produk.id, data.batasMinimum);
  await tx.riwayatHarga.create({ data: { produkId: produk.id, harga: data.hargaAcuan, berlakuMulai: new Date() } });
  await tx.logAktivitas.create({
    data: { penggunaId, aksi: "produk_dibuat", entitas: "produk", detail: { ...produk, hargaAcuan: data.hargaAcuan } },
  });
  return produk;
}
