import type { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import { buatCsvPenjualan, formatWaktuCsv, type BarisEkspor } from "../csv";
import type { FilterEksporKasir } from "../skema";
import { cabangSaringan } from "./query-transaksi";

const BATAS_BARIS = 10000;
export async function eksporPenjualan(tx: Prisma.TransactionClient, sesi: Sesi, filter: FilterEksporKasir): Promise<string> {
  const awal = new Date(`${filter.dari}T00:00:00+07:00`);
  const akhir = new Date(`${filter.sampai}T23:59:59.999+07:00`);
  const detail = await tx.detailTransaksi.findMany({
    where: { transaksi: {
      cabangId: cabangSaringan(sesi, filter.cabangId),
      waktuTransaksi: { gte: awal, lte: akhir },
      ...(filter.status === "semua" ? {} : { status: filter.status }),
    } },
    orderBy: [{ transaksiId: "asc" }, { id: "asc" }], take: BATAS_BARIS + 1,
    select: {
      id: true, batchId: true, jumlah: true, hargaSatuan: true, diskon: true, subtotal: true,
      transaksi: { select: { nomor: true, status: true, waktuTransaksi: true, cabang: { select: { kode: true } } } },
      produk: { select: { kode: true, nama: true, merek: true, ukuran: true, kategori: { select: { nama: true, tipe: true } } } },
    },
  });
  if (detail.length > BATAS_BARIS) throw new GalatApi(422, "VALIDASI", "Ekspor melebihi 10.000 baris. Persempit rentang tanggal atau pilih satu cabang.");
  const baris: BarisEkspor[] = detail.map((d) => ({
    detail_id: d.id, nomor_transaksi: d.transaksi.nomor, status: d.transaksi.status, waktu_transaksi_wib: formatWaktuCsv(d.transaksi.waktuTransaksi),
    cabang_kode: d.transaksi.cabang.kode, produk_kode: d.produk.kode, nama_produk: d.produk.nama, kategori: d.produk.kategori.nama, tipe_produk: d.produk.kategori.tipe,
    merek: d.produk.merek, ukuran: d.produk.ukuran, batch_id: d.batchId, jumlah: d.jumlah,
    harga_satuan: d.hargaSatuan.toString(), diskon_rupiah: d.diskon.toString(), subtotal: d.subtotal.toString(),
  }));
  return buatCsvPenjualan(baris);
}
