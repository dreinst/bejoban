import { createHash } from "node:crypto";
import type { InputTransaksi } from "../tipe";

export function sidikPermintaan(cabangId: number, input: InputTransaksi): string {
  return createHash("sha256").update(JSON.stringify({
    cabangId, metodeBayar: input.metodeBayar, perkiraanTotal: input.perkiraanTotal,
    baris: [...input.baris].sort((a, b) => a.produkId - b.produkId).map(({ produkId, jumlah }) => ({ produkId, jumlah })),
    diskon: input.diskon ? { jenis: input.diskon.jenis, nilai: input.diskon.nilai, alasan: input.diskon.alasan.trim() } : null,
    ...(input.susulan ? { susulan: { nomorManual: input.susulan.nomorManual.trim().toUpperCase(), waktuTransaksi: new Date(input.susulan.waktuTransaksi).toISOString(), alasan: input.susulan.alasan.trim() } } : {}),
  })).digest("hex");
}
