import type { AlasanSelisih, BarisOpnameDto } from "./tipe";

/** Isian satu baris di layar, sebelum disimpan. Stok fisik berupa teks supaya input boleh kosong sementara. */
export type Isian = { stokFisik: string; alasanSelisih: AlasanSelisih | ""; keteranganSelisih: string };

/** Saringan baris opname di layar draf dan hanya-baca. */
export type SaringanBaris = "berselisih" | "tanpa-alasan";

export function isianDariServer(b: BarisOpnameDto): Isian {
  return {
    stokFisik: String(b.stokFisik),
    alasanSelisih: b.alasanSelisih ?? "",
    keteranganSelisih: b.keteranganSelisih ?? "",
  };
}

/** Selisih dari isian; null bila stok fisik belum berupa bilangan bulat ≥ 0. */
export function selisihIsian(isian: Isian, stokSistem: number): number | null {
  if (isian.stokFisik.trim() === "") return null;
  const fisik = Number(isian.stokFisik);
  if (!Number.isInteger(fisik) || fisik < 0) return null;
  return fisik - stokSistem;
}

/** Baris berselisih yang alasannya belum dipilih: disorot dan menghalangi kirim. */
export function belumBeralasan(isian: Isian, stokSistem: number): boolean {
  const selisih = selisihIsian(isian, stokSistem);
  return selisih !== null && selisih !== 0 && isian.alasanSelisih === "";
}

/**
 * Apakah baris draf tampil di bawah saringan. `tersemat` berarti stok fisiknya sedang diketik selama saringan ini
 * aktif: baris itu tetap tampil walau selisihnya sementara 0 atau kosong, supaya input tidak hilang di tengah
 * ketikan (misalnya sistem 12, admin mengetik 120: di angka "12" selisihnya 0). Di "Belum beralasan", baris tetap
 * hilang begitu alasannya dipilih.
 */
export function cocokSaringanDraf(
  isian: Isian,
  stokSistem: number,
  saringan: SaringanBaris | null,
  tersemat: boolean,
): boolean {
  if (saringan === null) return true;
  if (saringan === "tanpa-alasan") return tersemat ? isian.alasanSelisih === "" : belumBeralasan(isian, stokSistem);
  if (tersemat) return true;
  const selisih = selisihIsian(isian, stokSistem);
  return selisih !== null && selisih !== 0;
}
