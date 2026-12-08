/**
 * Waktu disimpan UTC, dipakai dan ditampilkan dalam WIB (Asia/Jakarta).
 * Format tampilan memakai src/lib/format.ts milik Andrew supaya seragam.
 */
import { tz } from "@date-fns/tz";
import { format, startOfDay } from "date-fns";
import { waktu } from "./format";

export const ZONA_WIB = "Asia/Jakarta";
const wib = tz(ZONA_WIB);

type Masukan = Date | string | number;

/** Tanggal kalender WIB, "2026-12-06". Dipakai untuk kolom DATE dan pengelompokan per hari. */
export function tanggalWIB(d: Masukan): string {
  return format(d, "yyyy-MM-dd", { in: wib });
}

/** Tanggal WIB ringkas untuk nomor dokumen, "261206". */
export function tanggalNomorWIB(d: Masukan): string {
  return format(d, "yyMMdd", { in: wib });
}

/** Saat 00.00 WIB pada hari yang sama, sebagai Date (UTC). Untuk filter "hari ini" dan rentang tanggal. */
export function awalHariWIB(d: Masukan): Date {
  return new Date(+startOfDay(d, { in: wib }));
}

/** "23 Nov 2026, 10.42" (WIB). */
export function formatWaktuWIB(d: Masukan): string {
  return waktu(d);
}
