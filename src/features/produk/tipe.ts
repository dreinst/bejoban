/**
 * Tipe input dan respons area produk. Uang dikirim sebagai string ("850000").
 * Field `margin` hanya ada di respons untuk owner.
 */
import type { StatusHargaBatch } from "@/features/harga/tipe";

export type TipeKategori = "barang" | "jasa";

// ---------------------------------------------------------------------------
// Input (hasil validasi Joi)
// ---------------------------------------------------------------------------

export type InputKategoriBaru = { nama: string; tipe: TipeKategori };
export type InputKategoriUbah = { nama?: string; tipe?: TipeKategori; aktif?: boolean };

export type InputProdukBaru = {
  kode: string;
  nama: string;
  kategoriId: number;
  merek?: string | null;
  ukuran?: string | null;
  barcode?: string | null;
  hargaAcuan: number;
  batasMinimum: number;
};

export type InputProdukUbah = {
  nama?: string;
  kategoriId?: number;
  merek?: string | null;
  ukuran?: string | null;
  barcode?: string | null;
  hargaAcuan?: number;
  aktif?: boolean;
};

export type BarisSatuanProduk = { satuanId: number; isi: number; aktif: boolean };

export type InputSatuanMaster = { nama: string; isiTetap?: number | null };
export type InputSatuanMasterUbah = { aktif: boolean };

export type FilterProduk = {
  q?: string;
  kategoriId?: number;
  aktif?: "true" | "false";
  menipis?: "true";
  halaman?: number;
  per?: number;
};

// ---------------------------------------------------------------------------
// Respons
// ---------------------------------------------------------------------------

export type KategoriDto = {
  id: number;
  nama: string;
  tipe: TipeKategori;
  pakaiStok: boolean;
  aktif: boolean;
  jumlahProduk: number;
};

export type SatuanMasterDto = { id: number; nama: string; isiTetap: number | null; aktif: boolean };

export type SatuanProdukDto = {
  id: number;
  satuanId: number;
  nama: string;
  isi: number;
  isiTetap: number | null;
  aktif: boolean;
};

export type StokCabangDto = {
  cabangId: number;
  cabang: string;
  jumlah: number;
  batasMinimum: number;
  menipis: boolean;
  pecahan: string;
};

export type ProdukDto = {
  id: number;
  kode: string;
  nama: string;
  kategori: { id: number; nama: string; tipe: TipeKategori };
  merek: string | null;
  ukuran: string | null;
  barcode: string | null;
  hargaAcuan: string | null;
  aktif: boolean;
  stok: StokCabangDto[];
};

export type { StatusHargaBatch };

export type BatchDto = {
  id: number;
  cabangId: number;
  tanggalMasuk: string;
  jumlahAwal: number;
  sisa: number;
  hargaBeli: string;
  hargaJual: string;
  /** Hanya untuk owner. */
  margin?: string;
  sumber: string;
  statusHarga: StatusHargaBatch;
  hargaDiajukan?: string;
};

export type DetailProdukDto = ProdukDto & { satuan: SatuanProdukDto[]; batch: BatchDto[] };

export type KodeBerikutnyaDto = { kode: string };
