"use client";

import { useEffect, useState } from "react";

/** Jeda setelah berhenti mengetik sebelum pencarian dikirim, sama dengan pencarian produk. */
export const JEDA_CARI_MS = 300;

/** Nilai yang baru berubah setelah pengguna berhenti mengetik selama `jedaMs`. */
export function useNilaiTertunda<T>(nilai: T, jedaMs: number = JEDA_CARI_MS): T {
  const [tertunda, setTertunda] = useState(nilai);
  useEffect(() => {
    const t = setTimeout(() => setTertunda(nilai), jedaMs);
    return () => clearTimeout(t);
  }, [nilai, jedaMs]);
  return tertunda;
}
