/**
 * Tipe area harga dan tinjauan (docs/prd/04-harga-dan-tinjauan.md). Dipakai server dan klien, tanpa kode runtime.
 * Uang dikirim sebagai string. Field margin hanya diisi untuk owner.
 */
import type { Sesi } from "@/features/auth/peran";

export type StatusHargaBatch = "berlaku" | "menunggu" | "ditolak";
export type StatusPengajuan = "menunggu" | "disetujui" | "ditolak";
export type TipePengajuan = "restock" | "ubah_batch";
export type Keputusan = "setujui" | "tolak";
export type JenisTinjauan = "diskon" | "void" | "susulan" | "transfer";
export type StatusTinjauan = "belum_ditinjau" | "ditinjau" | "ditandai";

/** Yang melakukan aksi harga: dari sesi, atau dibuat sendiri oleh tes. */
export type PelakuHarga = Pick<Sesi, "uid" | "peran" | "cabangId" | "username">;

export type InputAjukanHarga = { batchId: number; hargaBaru: number; alasan: string };
export type InputKeputusan = { catatan?: string };
export type InputTandaiTinjauan = { status: Exclude<StatusTinjauan, "belum_ditinjau">; catatan?: string };

export type FilterPengajuan = {
  status?: StatusPengajuan;
  /** Nama atau kode produk. */
  q?: string;
  tipe?: TipePengajuan;
  cabangId?: number;
  halaman?: number;
  per?: number;
};

export type FilterTinjauan = {
  status?: StatusTinjauan;
  jenis?: JenisTinjauan;
  cabangId?: number;
  dari?: Date;
  sampai?: Date;
  halaman?: number;
  per?: number;
};

export type FilterBatch = { produkId: number; cabangId?: number };

export type PengajuanRingkasDto = {
  id: number;
  tipe: TipePengajuan;
  status: StatusPengajuan;
  dibuat: string;
  diputuskan: string | null;
  produk: { id: number; kode: string; nama: string };
  cabang: { id: number; nama: string };
  hargaLama: string;
  hargaBaru: string;
  pengaju: { id: number; username: string };
};

export type PengajuanDetailDto = PengajuanRingkasDto & {
  batch: { id: number; tanggalMasuk: string; sisa: number; hargaBeli: string; hargaJualSekarang: string };
  selisih: string;
  selisihPersen: number;
  /** Hanya untuk owner. */
  marginLamaPersen?: number | null;
  /** Hanya untuk owner. */
  marginBaruPersen?: number | null;
  alasan: string;
  catatanKeputusan: string | null;
  penyetuju: { id: number; username: string } | null;
};

export type HasilAjukanHarga = { id: number; status: StatusPengajuan };
export type HasilKeputusan = { id: number; status: StatusPengajuan };

export type RingkasanPengajuanDto = { menunggu: number; perStatus: Record<StatusPengajuan, number> };

export type BatchHargaDto = {
  id: number;
  cabang: { id: number; nama: string };
  tanggalMasuk: string;
  sisa: number;
  hargaBeli: string;
  hargaJual: string;
  statusHarga: StatusHargaBatch;
  hargaDiajukan?: string;
};

export type TinjauanDto = {
  id: number;
  jenis: JenisTinjauan;
  status: StatusTinjauan;
  ringkasan: string;
  nilai: string | null;
  dibuat: string;
  ditinjau: string | null;
  catatan: string | null;
  peninjau: { id: number; username: string } | null;
  transaksi: { id: number; nomor: string; sudahVoid: boolean } | null;
  transferId: number | null;
};

export type RingkasanTinjauanDto = { belumDitinjau: number; perJenis: Record<JenisTinjauan, number> };

export type HasilTandaiTinjauan = { id: number; status: StatusTinjauan };
