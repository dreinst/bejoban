/** Format angka dan waktu untuk tampilan. Waktu disimpan UTC dan selalu ditampilkan dalam WIB. */

const ZONA = "Asia/Jakarta";

export function rupiah(n: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n)}`;
}

export function angka(n: number, desimal = 0): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: desimal, minimumFractionDigits: 0 }).format(n);
}

/** Misalnya "18 Nov 2026". */
export function tanggal(d: Date | string | number): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: ZONA })
    .format(new Date(d))
    .replace(/\./g, "");
}

/** Misalnya "18 Nov". */
export function tanggalPendek(d: Date | string | number): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: ZONA })
    .format(new Date(d))
    .replace(/\./g, "");
}

/** Misalnya "23 Nov 2026, 10.42". */
export function waktu(d: Date | string | number): string {
  const t = new Date(d);
  const jam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: ZONA }).format(t);
  return `${tanggal(t)}, ${jam.replace(":", ".")}`;
}
