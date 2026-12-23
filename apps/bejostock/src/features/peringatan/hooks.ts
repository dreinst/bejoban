"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { panggilApi } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import type {
  BarisBatasDto,
  FilterPeringatan,
  HasilSimpanBatas,
  InputBatas,
  PeringatanDto,
  RingkasanPeringatanDto,
} from "./tipe";

/** Lama kartu peringatan baru disorot di halaman /peringatan. */
const DURASI_SOROTAN_MS = 4000;

export const kunci = {
  peringatan: ["peringatan"],
  semuaDaftar: ["peringatan", "daftar"],
  daftar: (filter: FilterPeringatan) => ["peringatan", "daftar", filter],
  ringkasan: ["peringatan", "ringkasan"],
  batas: ["peringatan", "batas"],
} as const;

function keQueryString(filter: FilterPeringatan): string {
  const q = new URLSearchParams();
  for (const [nama, nilai] of Object.entries(filter)) {
    if (nilai !== undefined && nilai !== "") q.set(nama, String(nilai));
  }
  return q.toString();
}

/** `aktif: false` menunda pengambilan, misalnya selama popover lonceng masih tertutup. */
export function useDaftarPeringatan(filter: FilterPeringatan, { aktif = true }: { aktif?: boolean } = {}) {
  return useQuery({
    queryKey: kunci.daftar(filter),
    queryFn: () => panggilApi<PeringatanDto[]>(`/api/v1/peringatan?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
    enabled: aktif,
  });
}

export function useRingkasanPeringatan() {
  return useQuery({
    queryKey: kunci.ringkasan,
    queryFn: async () => (await panggilApi<RingkasanPeringatanDto>("/api/v1/peringatan/ringkasan")).data,
  });
}

export function useDaftarBatas() {
  return useQuery({
    queryKey: kunci.batas,
    queryFn: async () => (await panggilApi<BarisBatasDto[]>("/api/v1/peringatan/batas")).data,
  });
}

export function useSimpanBatas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputBatas[]) =>
      (await panggilApi<HasilSimpanBatas>("/api/v1/peringatan/batas", { method: "PUT", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.peringatan }),
  });
}

/**
 * Muat ulang data peringatan saat peringatan dibuka/ditutup, stok berubah (jumlah di kartu dan tabel batas
 * diambil dari stok saat ini), atau koneksi pulih.
 */
export function useSegarkanPeringatanRealtime(): void {
  const queryClient = useQueryClient();
  const segarkanSemua = () => queryClient.invalidateQueries({ queryKey: kunci.peringatan });
  useEventRealtime("peringatan:baru", segarkanSemua);
  useEventRealtime("peringatan:ditutup", segarkanSemua);
  // Ringkasan ikut disegarkan karena jumlah habis/menipis bergantung pada stok saat ini, bukan hanya pada
  // peringatan yang dibuka atau ditutup.
  useEventRealtime("stok:berubah", () => {
    queryClient.invalidateQueries({ queryKey: kunci.semuaDaftar });
    queryClient.invalidateQueries({ queryKey: kunci.ringkasan });
    queryClient.invalidateQueries({ queryKey: kunci.batas });
  });
  useSaatTersambungUlang(segarkanSemua);
}

/** Id peringatan yang baru masuk lewat event, disorot sebentar lalu hilang sendiri. */
export function useSorotanPeringatanBaru(): ReadonlySet<number> {
  const [disorot, setDisorot] = useState<ReadonlySet<number>>(new Set());
  useEventRealtime("peringatan:baru", (data) => {
    setDisorot((lama) => new Set(lama).add(data.id));
    setTimeout(() => {
      setDisorot((lama) => {
        const baru = new Set(lama);
        baru.delete(data.id);
        return baru;
      });
    }, DURASI_SOROTAN_MS);
  });
  return disorot;
}
