/** Menggabungkan nama class, mengabaikan nilai kosong. */
export function cn(...bagian: Array<string | false | null | undefined>): string {
  return bagian.filter(Boolean).join(" ");
}
