import type { DiskonNota } from "./tipe";

export const PESAN_DISKON_TIDAK_VALID = "Masukkan diskon yang valid. Total setelah diskon minimal Rp1.";

export function hitungDiskonNota(subtotal: string, input?: Pick<DiskonNota, "jenis" | "nilai">): { diskon: string; total: string } | null {
  if (!/^\d+$/.test(subtotal)) return null;
  const dasar = BigInt(subtotal);
  if (dasar === BigInt(0)) return null;
  if (!input) return { diskon: "0", total: dasar.toString() };
  let diskon: bigint;
  if (input.jenis === "persen") {
    const bagian = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(input.nilai);
    if (!bagian) return null;
    const basis = BigInt(bagian[1]) * BigInt(100) + BigInt((bagian[2] ?? "").padEnd(2, "0"));
    if (basis > BigInt(10000)) return null;
    diskon = (dasar * basis + BigInt(5000)) / BigInt(10000);
  } else {
    if (!/^\d{1,12}$/.test(input.nilai)) return null;
    diskon = BigInt(input.nilai);
  }
  if (diskon >= dasar) return null;
  return { diskon: diskon.toString(), total: (dasar - diskon).toString() };
}

/** Sisa pembulatan diberikan ke pecahan terbesar; urutan baris memecahkan nilai yang sama. */
export function bagiDiskon(subtotal: string[], nominal: string): string[] {
  const dasar = subtotal.map(BigInt);
  const total = dasar.reduce((n, x) => n + x, BigInt(0));
  const diskon = BigInt(nominal);
  if (diskon < BigInt(0) || diskon > total || dasar.some((x) => x < BigInt(0))) throw new RangeError("Diskon di luar subtotal");
  if (total === BigInt(0)) return dasar.map(() => "0");
  const baris = dasar.map((x, i) => ({ i, nilai: x * diskon / total, sisa: x * diskon % total }));
  let sisa = diskon - baris.reduce((n, x) => n + x.nilai, BigInt(0));
  for (const b of [...baris].sort((a, b) => a.sisa === b.sisa ? a.i - b.i : a.sisa > b.sisa ? -1 : 1)) {
    if (sisa === BigInt(0)) break;
    b.nilai++;
    sisa--;
  }
  return baris.map((b) => b.nilai.toString());
}
