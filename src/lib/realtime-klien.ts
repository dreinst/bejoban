"use client";

/**
 * Hook realtime di browser (docs/prd/00-konteks-umum.md bagian 9).
 * Memakai satu koneksi SSE bersama milik Andrew (src/features/stok/realtime.tsx), yang sudah dibuka oleh
 * `PenyambungRealtime` di kerangka aplikasi. Tidak membuka koneksi baru.
 *
 *   useEventRealtime("pengajuan:baru", () => queryClient.invalidateQueries({ queryKey: ["pengajuan"] }));
 *   useSaatTersambungUlang(() => queryClient.invalidateQueries());
 */
import { useSiaranAplikasi, useSiaranStok, useSinkronUlang } from "@/features/stok/realtime";
import type { NamaEvent, PayloadEvent } from "./realtime-tipe";

export function useEventRealtime<N extends NamaEvent>(nama: N, handler: (data: PayloadEvent[N]) => void): void {
  // stok:berubah berasal dari siaran stok (buku_stok); event lain dari papan event.
  useSiaranStok((p) => {
    if (nama !== "stok:berubah") return;
    const data: PayloadEvent["stok:berubah"] = {
      produkId: p.produkId,
      cabangId: p.cabangId,
      jumlah: p.saldoAkhir,
      sumber: p.tipe,
    };
    handler(data as PayloadEvent[N]);
  });
  useSiaranAplikasi((p) => {
    if (p.nama === nama) handler(p.data as PayloadEvent[N]);
  });
}

/**
 * Dipanggil setelah koneksi pulih. Event selama terputus tidak dikirim ulang, jadi muat ulang data halaman
 * (misalnya `queryClient.invalidateQueries()`).
 */
export const useSaatTersambungUlang = useSinkronUlang;
