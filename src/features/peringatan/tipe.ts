/**
 * Tipe area peringatan stok (docs/prd/03-peringatan-stok.md). Dipakai server dan klien, tanpa kode runtime.
 */

export type StatusPeringatan = "aktif" | "ditutup";

/** Habis = stok 0, menipis = masih ada tetapi sudah sama dengan atau di bawah batas. Hanya untuk peringatan aktif. */
export type TingkatPeringatan = "habis" | "menipis";

export type FilterPeringatan = {
  status?: StatusPeringatan;
  tingkat?: TingkatPeringatan;
  cabangId?: number;
  kategoriId?: number;
  q?: string;
  halaman?: number;
  per?: number;
};

/** `batas` ikut dikirim supaya status cabang lain (aman/menipis/habis) dihitung dengan batasnya sendiri. */
export type StokCabangLainDto = { cabangId: number; nama: string; jumlah: number; batas: number };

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

/** `jumlah` adalah banyak peringatan aktif, `habis` bagian darinya yang stoknya 0. */
export type RingkasanPeringatanDto = {
  totalAktif: number;
  totalHabis: number;
  perCabang: { cabangId: number; nama: string; jumlah: number; habis: number }[];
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
