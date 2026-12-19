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

/** DECIMAL(12,0): paling banyak 12 digit rupiah. */
export const DIGIT_RUPIAH_MAKS = 12;

/** 1500000 → "1.500.000", tanpa awalan "Rp", untuk isi kolom input. Nilai kosong atau tak sah → "". */
export function pisahRibuan(nilai: number | undefined): string {
  if (nilai === undefined || !Number.isFinite(nilai)) return "";
  return formatAngka.format(Math.trunc(nilai));
}

/** Tanda minus sebelum digit pertama ("-5000", "Rp -5.000"). Garis penutup seperti "Rp5.000,-" bukan minus. */
export function apakahRupiahMinus(teks: string): boolean {
  return /^\D*[-\u2212]/.test(teks);
}

/** Koma desimal gaya Indonesia di ujung teks: ",00", ",5", atau ",-". Tiga digit setelah koma berarti ribuan. */
const PECAHAN_DI_UJUNG = /,(\d{1,2}|-)?\s*$/;

/**
 * Teks ketikan pengguna menjadi rupiah bulat: "1.500.000", "Rp 1500000", atau "1,500,000" → 1500000.
 * Pecahan rupiah di ujung ("Rp 1.500.000,00" hasil salin dari nota atau bank) dibuang, bukan ikut menjadi digit
 * yang membuat nilainya 100 kali lipat. Sisanya: semua selain digit dibuang dan digit dibatasi DIGIT_RUPIAH_MAKS.
 * Tanpa digit → undefined (kolom kosong).
 */
export function bacaAngkaRupiah(teks: string): number | undefined {
  const digit = teks.replace(PECAHAN_DI_UJUNG, "").replace(/\D/g, "").slice(0, DIGIT_RUPIAH_MAKS);
  if (digit === "") return undefined;
  return Number(digit);
}
