import { tz } from "@date-fns/tz";
import { format } from "date-fns";

const KOLOM = ["detail_id", "nomor_transaksi", "status", "waktu_transaksi_wib", "cabang_kode", "produk_kode", "nama_produk", "kategori", "tipe_produk", "merek", "ukuran", "batch_id", "jumlah", "harga_satuan", "diskon_rupiah", "subtotal"] as const;
export type BarisEkspor = {
  detail_id: number; nomor_transaksi: string; status: "selesai" | "void"; waktu_transaksi_wib: string;
  cabang_kode: string; produk_kode: string; nama_produk: string; kategori: string; tipe_produk: "barang" | "jasa";
  merek: string | null; ukuran: string | null; batch_id: number | null; jumlah: number;
  harga_satuan: string; diskon_rupiah: string; subtotal: string;
};

function sel(nilai: string | number | null): string {
  let teks = nilai === null ? "" : String(nilai);
  // Excel dapat mengabaikan spasi/kontrol sebelum penanda formula.
  if (typeof nilai === "string" && (/^\s*[=+\-@]/.test(teks) || /^[\t\r\n]/.test(teks))) teks = "'" + teks;
  return /[",\r\n;]/.test(teks) ? `"${teks.replace(/"/g, '""')}"` : teks;
}

export function formatWaktuCsv(waktu: Date): string {
  return format(waktu, "yyyy-MM-dd'T'HH:mm:ssXXX", { in: tz("Asia/Jakarta") });
}

export function buatCsvPenjualan(baris: BarisEkspor[]): string {
  return "\uFEFF" + [KOLOM.join(","), ...baris.map((b) => KOLOM.map((k) => sel(b[k])).join(","))].join("\r\n") + "\r\n";
}
