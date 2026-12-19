/** Satu kunci untuk satu isian transaksi; pemanggil menyimpannya sampai isian berubah. */
export function buatKunciTransaksi(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  // getRandomValues juga tersedia pada HTTP biasa. Tetapkan bit versi 4 dan varian RFC 4122.
  const byte = crypto.getRandomValues(new Uint8Array(16));
  byte[6] = (byte[6] & 0x0f) | 0x40;
  byte[8] = (byte[8] & 0x3f) | 0x80;
  const hex = Array.from(byte, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
