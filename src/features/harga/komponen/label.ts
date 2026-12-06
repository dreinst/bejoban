import { formatRupiah } from "@/lib/rupiah";
import type { JenisTinjauan, StatusPengajuan, StatusTinjauan, TipePengajuan } from "../tipe";

type VarianBadge = "default" | "secondary" | "outline" | "destructive" | "sukses" | "peringatan" | "gelap";

export const LABEL_STATUS: Record<StatusPengajuan, string> = {
  menunggu: "Menunggu",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export const VARIAN_STATUS: Record<StatusPengajuan, VarianBadge> = {
  menunggu: "peringatan",
  disetujui: "sukses",
  ditolak: "destructive",
};

export const LABEL_TIPE: Record<TipePengajuan, string> = {
  restock: "Restock",
  ubah_batch: "Ubah harga batch",
};

export const LABEL_JENIS: Record<JenisTinjauan, string> = {
  diskon: "Diskon",
  void: "Void",
  susulan: "Nota susulan",
  transfer: "Transfer",
};

export const LABEL_STATUS_TINJAUAN: Record<StatusTinjauan, string> = {
  belum_ditinjau: "Belum ditinjau",
  ditinjau: "Ditinjau",
  ditandai: "Ditandai",
};

export const VARIAN_STATUS_TINJAUAN: Record<StatusTinjauan, VarianBadge> = {
  belum_ditinjau: "peringatan",
  ditinjau: "sukses",
  ditandai: "destructive",
};

/** "+Rp 50.000 (5%)" atau "-Rp 50.000 (-16,7%)". */
export function teksSelisih(selisih: number, persen: number): string {
  const tanda = selisih > 0 ? "+" : "";
  const persenTeks = persen.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return `${tanda}${formatRupiah(selisih)} (${tanda}${persenTeks}%)`;
}
