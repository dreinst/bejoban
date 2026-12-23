/**
 * Status stok (murni, tanpa database). Aturan dari catatan Figma Kelompok 3:
 * habis kalau stok 0, menipis kalau stok <= batas minimum, selain itu aman.
 * Status satu produk mengikuti cabang yang paling kritis.
 */

export type StatusStok = "habis" | "menipis" | "aman";

export const LABEL_STATUS: Record<StatusStok, string> = {
  habis: "Stok habis",
  menipis: "Stok menipis",
  aman: "Stok aman",
};

const URUTAN: Record<StatusStok, number> = { habis: 0, menipis: 1, aman: 2 };

export function statusCabang(jumlah: number, batasMinimum: number): StatusStok {
  if (jumlah <= 0) return "habis";
  if (jumlah <= batasMinimum) return "menipis";
  return "aman";
}

export function statusTerburuk(daftar: StatusStok[]): StatusStok {
  return daftar.reduce<StatusStok>((buruk, s) => (URUTAN[s] < URUTAN[buruk] ? s : buruk), "aman");
}

export function isStatusStok(v: unknown): v is StatusStok {
  return v === "habis" || v === "menipis" || v === "aman";
}

const LABEL_TIPE: Record<string, string> = {
  jual: "transaksi kasir",
  masuk: "barang masuk",
  opname: "opname",
  transfer: "transfer stok",
  void: "void transaksi",
};

export function labelTipeMutasi(tipe: string): string {
  return LABEL_TIPE[tipe] ?? tipe;
}
