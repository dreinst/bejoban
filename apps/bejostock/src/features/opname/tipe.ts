/**
 * Tipe area stok opname (docs/prd/05-stok-opname.md). Dipakai server dan klien, tanpa kode runtime.
 * Uang dikirim sebagai string.
 */
import type { Sesi } from "@/features/auth/peran";

export type StatusOpname = "DRAFT" | "SUBMITTED" | "FINALIZED";
export type AlasanSelisih = "rusak" | "hilang" | "salah_catat";

/** Yang melakukan aksi opname: dari sesi, atau dibuat sendiri oleh tes. */
export type PelakuOpname = Pick<Sesi, "uid" | "peran" | "cabangId">;

export type InputItemOpname = {
  produkId: number;
  stokFisik: number;
  alasanSelisih?: AlasanSelisih | null;
  keteranganSelisih?: string | null;
};

export type InputSimpanItem = { baris: InputItemOpname[] };

/** Salah satu: semua produk barang aktif, satu kategori, atau satu produk. */
export type InputMuatProduk = { semua?: boolean; kategoriId?: number; produkId?: number };

export type InputKembalikan = { catatan: string };

export type FilterOpname = { status?: StatusOpname; cabangId?: number; halaman?: number; per?: number };

export type OpnameRingkasDto = {
  id: number;
  nomor: string;
  cabang: { id: number; nama: string };
  /** Akun yang membuat opname. Tabel pengguna belum punya kolom nama, jadi yang tampil username. */
  penginput: { id: number; username: string };
  tanggal: string;
  status: StatusOpname;
  jumlahBaris: number;
  jumlahBerselisih: number;
};

export type BarisOpnameDto = {
  produkId: number;
  kode: string;
  nama: string;
  kategori: string;
  stokSistem: number;
  stokFisik: number;
  selisih: number;
  alasanSelisih: AlasanSelisih | null;
  keteranganSelisih: string | null;
  /** Terisi setelah final: stok saat finalisasi sebelum koreksi. */
  stokSebelumKoreksi: number | null;
  stokAkhir: number | null;
};

export type RingkasanAlasanDto = {
  /** null untuk baris berselisih yang belum diberi alasan (draf). */
  alasan: AlasanSelisih | null;
  jumlahBaris: number;
  unit: number;
  estimasiNilai: string;
};

export type RingkasanOpnameDto = {
  jumlahProduk: number;
  jumlahBerselisih: number;
  perAlasan: RingkasanAlasanDto[];
  /** Selisih × harga beli batch tertua yang masih bersisa (atau batch terbaru bila habis), bertanda. */
  estimasiNilai: string;
};

export type BatchBerubahDto = {
  batchId: number;
  produkId: number;
  nama: string;
  perubahan: number;
  /** true bila batch ini dibuat oleh opname (selisih plus). */
  batchPenyesuaian: boolean;
  tanggalMasuk: string;
};

export type OpnameDetailDto = OpnameRingkasDto & {
  submittedAt: string | null;
  finalizedAt: string | null;
  finalisator: { id: number; username: string } | null;
  catatanOwner: string | null;
  baris: BarisOpnameDto[];
  ringkasan: RingkasanOpnameDto;
  batchBerubah: BatchBerubahDto[];
};

export type HasilAksiOpname = { id: number; nomor: string; status: StatusOpname };
export type HasilMuatProduk = { ditambah: number; dilewati: number };
export type HasilSimpanItem = { disimpan: number };
