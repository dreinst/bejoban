import { GalatKlien, pesanGalat } from "@/lib/api-klien";

/**
 * Pasang pesan galat per field dari server ke kolom form yang dikenal, lalu kembalikan pesan umum.
 * Kunci detail yang tidak cocok kolom mana pun ikut ditampilkan di pesan umum.
 */
export function terapkanGalatServer<K extends string>(
  galat: unknown,
  kolom: readonly K[],
  setel: (kolom: K, pesan: string) => void,
): string {
  if (!(galat instanceof GalatKlien) || !galat.detail) return pesanGalat(galat);
  const lain: string[] = [];
  for (const [kunci, pesan] of Object.entries(galat.detail)) {
    const cocok = kolom.find((k) => k === kunci);
    if (cocok) setel(cocok, pesan);
    else lain.push(kunci === "_" ? pesan : `${kunci}: ${pesan}`);
  }
  if (lain.length === 0) return galat.message;
  return `${galat.message} ${lain.join(". ")}`;
}
