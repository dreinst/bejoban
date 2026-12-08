/**
 * Uang = rupiah bulat (DECIMAL(12,0)). Hitung dengan Prisma.Decimal di server, kirim ke klien sebagai string,
 * format di UI dengan formatRupiah. Aman dipakai di komponen klien (tidak mengimpor runtime Prisma).
 */
import type { Prisma } from "@/generated/prisma/client";

type Decimal = Prisma.Decimal;

const formatAngka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** "Rp 850.000". Menerima string dari API ("850000"), number, atau Decimal. Nilai tak sah menjadi "Rp -". */
export function formatRupiah(v: string | number | { toString(): string }): string {
  const n = typeof v === "number" ? v : Number(v.toString());
  if (!Number.isFinite(n)) return "Rp -";
  const teks = formatAngka.format(Math.abs(n));
  return n < 0 ? `-Rp ${teks}` : `Rp ${teks}`;
}

// Konstanta pembulatan decimal.js (dipakai Prisma.Decimal). Ditulis sebagai angka supaya file ini
// tidak memuat runtime Prisma.
const ROUND_HALF_UP = 4;
const ROUND_FLOOR = 3;

/**
 * Bulatkan ke rupiah utuh. "terdekat": 0,5 ke atas (harga per pcs dari harga karton, dll.).
 * "bawah": selalu ke bawah (misalnya potongan yang tidak boleh melebihi batas).
 */
export function bulatkanRupiah(d: Decimal, mode: "terdekat" | "bawah" = "terdekat"): Decimal {
  return d.toDecimalPlaces(0, mode === "terdekat" ? ROUND_HALF_UP : ROUND_FLOOR);
}
