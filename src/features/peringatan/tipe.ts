/**
 * Tipe area peringatan stok (docs/prd/03-peringatan-stok.md). Dipakai server dan klien, tanpa kode runtime.
 */

export type StatusPeringatan = "aktif" | "ditutup";

export type FilterPeringatan = {
  status?: StatusPeringatan;
  cabangId?: number;
  kategoriId?: number;
  q?: string;
  halaman?: number;
  per?: number;
};

export type StokCabangLainDto = { cabangId: number; nama: string; jumlah: number };

/** `jumlah` adalah stok saat ini di stok_cabang, bukan jumlah saat peringatan dibuat. */
export type PeringatanDto = {
  id: number;
  status: StatusPeringatan;
  dibuat: string;
  ditutup: string | null;
  produk: { id: number; kode: string; nama: string };
  cabang: { id: number; nama: string };
  jumlah: number;
  batas: number;
  stokCabangLain: StokCabangLainDto[];
};

export type RingkasanPeringatanDto = {
  totalAktif: number;
  perCabang: { cabangId: number; nama: string; jumlah: number }[];
};

export type BarisBatasDto = {
  produkId: number;
  kode: string;
  nama: string;
  kategori: { id: number; nama: string };
  batas: number;
  stok: StokCabangLainDto[];
};

export type InputBatas = { produkId: number; batas: number };

export type HasilSimpanBatas = { jumlahDiubah: number };
