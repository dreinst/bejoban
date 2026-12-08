"use client";

/**
 * Koneksi real-time di browser: satu EventSource per tab ke /api/stok/siaran, dibagi semua komponen.
 * - `PenyambungRealtime` dipasang di kerangka aplikasi supaya indikator di sidebar selalu hidup.
 * - `useKoneksiStok` memberi status (aktif, menyambung ulang, terputus) dan jam sinkron terakhir.
 * - `useSiaranStok` dipanggil tiap ada perubahan stok, `useSinkronUlang` sesudah koneksi pulih
 *   (perubahan selama terputus tidak ikut terkirim, jadi data halaman perlu dimuat ulang).
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { KirimanAplikasi } from "@/lib/realtime-tipe";

export type StatusKoneksi = "menyambung" | "aktif" | "menyambung-ulang" | "terputus";
export type KeadaanKoneksi = { status: StatusKoneksi; sinkron: number | null };
export type PeristiwaStokKlien = {
  produkId: number;
  cabangId: number;
  perubahan: number;
  saldoAkhir: number;
  tipe: string;
  refId: string | null;
  pesan: string;
};

// Kalau belum tersambung lagi dalam waktu ini, status berubah dari "menyambung ulang" menjadi "terputus".
const BATAS_MENYAMBUNG_MS = 10_000;
const AWAL: KeadaanKoneksi = { status: "menyambung", sinkron: null };

let keadaan: KeadaanKoneksi = AWAL;
let es: EventSource | null = null;
let pemakai = 0;
let timerPutus: ReturnType<typeof setTimeout> | null = null;
const pengamat = new Set<() => void>();
const pendengarStok = new Set<(p: PeristiwaStokKlien) => void>();
const pendengarPulih = new Set<() => void>();
const pendengarAplikasi = new Set<(p: KirimanAplikasi) => void>();

function ubah(baru: Partial<KeadaanKoneksi>) {
  keadaan = { ...keadaan, ...baru };
  for (const fn of pengamat) fn();
}

function hentikanTimer() {
  if (timerPutus) clearTimeout(timerPutus);
  timerPutus = null;
}

function buka() {
  if (es || typeof window === "undefined") return;
  const sumber = new EventSource("/api/stok/siaran");
  es = sumber;
  const tersambung = () => {
    const sebelumnya = keadaan.status;
    hentikanTimer();
    ubah({ status: "aktif", sinkron: Date.now() });
    if (sebelumnya === "menyambung-ulang" || sebelumnya === "terputus") for (const fn of pendengarPulih) fn();
  };
  sumber.addEventListener("detak", tersambung);
  sumber.addEventListener("stok", (e) => {
    tersambung();
    let p: PeristiwaStokKlien;
    try {
      p = JSON.parse((e as MessageEvent<string>).data);
    } catch {
      return;
    }
    for (const fn of pendengarStok) fn(p);
  });
  // Event fitur lain lewat koneksi yang sama (src/lib/realtime.ts). Dipakai lewat src/lib/realtime-klien.ts.
  sumber.addEventListener("aplikasi", (e) => {
    tersambung();
    let p: KirimanAplikasi;
    try {
      p = JSON.parse((e as MessageEvent<string>).data);
    } catch {
      return;
    }
    for (const fn of pendengarAplikasi) fn(p);
  });
  sumber.onerror = () => {
    if (es !== sumber) return;
    if (sumber.readyState === EventSource.CLOSED) {
      // Server menolak (misalnya sesi berakhir). EventSource tidak mencoba lagi sendiri.
      es = null;
      hentikanTimer();
      ubah({ status: "terputus" });
      return;
    }
    if (keadaan.status !== "terputus") ubah({ status: "menyambung-ulang" });
    timerPutus ??= setTimeout(() => {
      timerPutus = null;
      if (keadaan.status !== "aktif") ubah({ status: "terputus" });
    }, BATAS_MENYAMBUNG_MS);
  };
}

function tutup() {
  es?.close();
  es = null;
  hentikanTimer();
}

/** Tombol "Coba lagi": buang koneksi lama dan sambung dari awal. */
export function sambungUlang() {
  tutup();
  ubah({ status: "menyambung-ulang" });
  buka();
}

export function PenyambungRealtime() {
  useEffect(() => {
    pemakai++;
    buka();
    // Jaringan perangkat mati: tutup koneksi supaya status jujur, lalu sambung lagi begitu jaringan kembali.
    const putus = () => {
      tutup();
      ubah({ status: "terputus" });
    };
    const kembali = () => sambungUlang();
    window.addEventListener("offline", putus);
    window.addEventListener("online", kembali);
    return () => {
      window.removeEventListener("offline", putus);
      window.removeEventListener("online", kembali);
      pemakai--;
      if (pemakai === 0) {
        tutup();
        keadaan = AWAL;
      }
    };
  }, []);
  return null;
}

function langgan(fn: () => void) {
  pengamat.add(fn);
  return () => {
    pengamat.delete(fn);
  };
}

export function useKoneksiStok(): KeadaanKoneksi {
  return useSyncExternalStore(
    langgan,
    () => keadaan,
    () => AWAL,
  );
}

export function useSiaranStok(fn: (p: PeristiwaStokKlien) => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const f = (p: PeristiwaStokKlien) => ref.current(p);
    pendengarStok.add(f);
    return () => {
      pendengarStok.delete(f);
    };
  }, []);
}

export function useSiaranAplikasi(fn: (p: KirimanAplikasi) => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const f = (p: KirimanAplikasi) => ref.current(p);
    pendengarAplikasi.add(f);
    return () => {
      pendengarAplikasi.delete(f);
    };
  }, []);
}

export function useSinkronUlang(fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const f = () => ref.current();
    pendengarPulih.add(f);
    return () => {
      pendengarPulih.delete(f);
    };
  }, []);
}

/** Jam sinkron untuk pesan, misalnya "10.42 WIB". */
export function jamWib(ms: number): string {
  return `${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(ms)} WIB`;
}
