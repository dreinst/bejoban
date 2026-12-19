// Pembantu bersama untuk gambar ban (roda-ban.tsx) dan velg (velg.tsx). Semua SVG memakai viewBox 0 0 200 200.

export const SUDUT_PENUH = 360;

/** Lapisan yang berputar bersama; 60 detik per putaran, diam bila pengguna memilih mengurangi animasi. */
export const KELAS_PUTAR =
  "absolute inset-0 size-full animate-spin fill-none [animation-duration:60s] motion-reduce:animate-none";

export function urutanSampai(jumlah: number): number[] {
  return Array.from({ length: jumlah }, (_, urutan) => urutan);
}

export function putarDiTengah(sudut: number): string {
  return `rotate(${sudut} 100 100)`;
}
