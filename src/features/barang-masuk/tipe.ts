/**
 * Tipe input dan DTO area barang masuk. Uang dikirim ke klien sebagai string, waktu sebagai ISO (UTC).
 */
import type { StatusHargaBatch } from "@/features/produk/tipe";

export type JenisPemasok = "distributor" | "rekanan";

export type BarisBarangMasukInput = {
  produkId: number;
  satuanId: number;
  /** Dalam satuan terpilih (lusin, karton, pcs). */
  jumlah: number;
  /** Per satuan terpilih. */
  hargaBeliSatuan: number;
  /** Selalu per pcs. */
  hargaJual: number;
  alasanHarga?: string;
};

/** Tanggal dari form berupa teks; Joi mengubahnya menjadi Date. */
export type InputBarangMasuk = {
  cabangId?: number;
  pemasok: string;
  jenisPemasok: JenisPemasok;
  tanggalPesan?: Date | string | null;
  tanggalTerima?: Date | string;
  baris: BarisBarangMasukInput[];
};

export type FilterBarangMasuk = {
  dari?: Date | string;
  sampai?: Date | string;
  cabangId?: number;
  produkId?: number;
  pemasok?: string;
  halaman?: number;
  per?: number;
};

export type BarisTersimpanDto = {
  produkId: number;
  jumlahPcs: number;
  hargaBeliPcs: string;
  hargaJualBatch: string;
  statusHarga: StatusHargaBatch;
  pengajuanId?: number;
};

export type BarangMasukTersimpanDto = { id: number; nomor: string; baris: BarisTersimpanDto[] };

export type BarangMasukRingkasDto = {
  id: number;
  nomor: string;
  tanggalTerima: string;
  cabang: { id: number; nama: string } | null;
  pemasok: string;
  jenisPemasok: JenisPemasok;
  pencatat: string;
  jumlahBaris: number;
  totalPcs: number;
};

export type BarisDetailBarangMasukDto = {
  id: number;
  produk: { id: number; kode: string; nama: string };
  satuan: string;
  jumlahSatuan: number;
  isiSatuan: number;
  jumlahPcs: number;
  hargaBeliSatuan: string;
  hargaBeliPcs: string;
  /** Harga jual per pcs yang diinput. */
  hargaJualInput: string;
  batch: {
    id: number;
    hargaJual: string;
    sisa: number;
    statusHarga: StatusHargaBatch;
    hargaDiajukan?: string;
  } | null;
};

export type DetailBarangMasukDto = Omit<BarangMasukRingkasDto, "jumlahBaris" | "totalPcs"> & {
  /** "YYYY-MM-DD" atau null. */
  tanggalPesan: string | null;
  baris: BarisDetailBarangMasukDto[];
};
