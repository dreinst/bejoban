"use client";

import { toast } from "@/components/ui/toast";
import { useEventRealtime } from "@/lib/realtime-klien";

const LAMA_NOTIFIKASI_MS = 8000;

/** Dipasang untuk owner di kerangka aplikasi: toast setiap admin membuat produk baru. */
export function NotifikasiProdukBaru() {
  useEventRealtime("produk:baru", (data) => {
    const asal = data.cabang ? ` (${data.cabang})` : "";
    toast.add({
      title: "Produk baru dari admin",
      description: `${data.kode} · ${data.nama}, dibuat ${data.pembuat}${asal}`,
      type: "info",
      timeout: LAMA_NOTIFIKASI_MS,
    });
  });
  return null;
}
