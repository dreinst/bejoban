/**
 * Papan event realtime di server (docs/prd/00-konteks-umum.md bagian 9).
 *
 * Event dikirim ke browser lewat koneksi SSE milik Andrew (/api/stok/siaran), sebagai `event: aplikasi`.
 * Route itu memasang `dengarEvent` dan hanya meneruskan event yang ruangnya cocok dengan sesi penerima.
 * Perubahan stok tidak perlu dikirim lewat sini: siaran stok Andrew sudah membacanya dari buku_stok.
 *
 * Kirim event hanya SETELAH transaksi commit. Pola: aksi mengembalikan `{ hasil, event }`, route handler
 * memanggil `kirimSemua(event)` setelah aksi selesai.
 *
 * Batasan: papan ini ada di memori satu proses Node. Cukup untuk `next start` satu proses di VPS (sama
 * seperti kebutuhan SSE). Kalau nanti berjalan lebih dari satu proses, perlu perantara (misalnya tabel atau Redis).
 */
import type { EventRealtime, NamaEventAplikasi, PayloadEvent, Ruang } from "./realtime-tipe";

export type { EventRealtime, Ruang } from "./realtime-tipe";

export type PeristiwaAplikasi = { ruang: Ruang[]; nama: NamaEventAplikasi; data: unknown; waktuServer: string };
type Pendengar = (p: PeristiwaAplikasi) => void;

const g = globalThis as unknown as { __papanEvent?: Set<Pendengar> };
const pendengar = (g.__papanEvent ??= new Set());

export function kirimEvent<N extends NamaEventAplikasi>(ruang: Ruang | Ruang[], nama: N, data: PayloadEvent[N]): void {
  const p: PeristiwaAplikasi = {
    ruang: Array.isArray(ruang) ? ruang : [ruang],
    nama,
    data,
    waktuServer: new Date().toISOString(),
  };
  for (const fn of pendengar) {
    try {
      fn(p);
    } catch (e) {
      console.error("Pendengar event realtime gagal", e);
    }
  }
}

/** Kirim daftar event hasil aksi. Panggil setelah transaksi commit. */
export function kirimSemua(daftar: EventRealtime[]): void {
  for (const e of daftar) kirimEvent(e.ruang, e.nama, e.data as never);
}

export function dengarEvent(fn: Pendengar): () => void {
  pendengar.add(fn);
  return () => {
    pendengar.delete(fn);
  };
}

/** Ruang yang diikuti sebuah sesi. */
export function ruangSesi(sesi: { uid: number; peran: "owner" | "admin"; cabangId: number | null }): Ruang[] {
  const ruang: Ruang[] = ["semua", `pengguna:${sesi.uid}`];
  if (sesi.peran === "owner") ruang.push("owner");
  else if (sesi.cabangId !== null) ruang.push(`cabang:${sesi.cabangId}`);
  return ruang;
}

/** true kalau salah satu ruang event diikuti penerima. */
export function bolehTerima(ruangEvent: readonly Ruang[], ruangPenerima: readonly Ruang[]): boolean {
  return ruangEvent.some((r) => ruangPenerima.includes(r));
}
