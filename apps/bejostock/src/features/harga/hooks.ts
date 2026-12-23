"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { panggilApi } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import type {
  BatchHargaDto,
  FilterPengajuan,
  FilterTinjauan,
  HasilAjukanHarga,
  HasilKeputusan,
  HasilTandaiTinjauan,
  InputAjukanHarga,
  InputKeputusan,
  InputTandaiTinjauan,
  Keputusan,
  PengajuanDetailDto,
  PengajuanRingkasDto,
  RingkasanPengajuanDto,
  RingkasanTinjauanDto,
  TinjauanDto,
} from "./tipe";

/** Filter tinjauan di klien memakai teks tanggal "yyyy-MM-dd" dari <input type="date">. */
export type FilterTinjauanKlien = Omit<FilterTinjauan, "dari" | "sampai"> & { dari?: string; sampai?: string };

export const kunci = {
  pengajuan: ["harga", "pengajuan"],
  daftar: (filter: FilterPengajuan) => ["harga", "pengajuan", "daftar", filter],
  ringkasan: ["harga", "pengajuan", "ringkasan"],
  detail: (id: number) => ["harga", "pengajuan", "detail", id],
  batch: (produkId: number) => ["harga", "batch", produkId],
  tinjauan: ["harga", "tinjauan"],
  daftarTinjauan: (filter: FilterTinjauanKlien) => ["harga", "tinjauan", "daftar", filter],
  ringkasanTinjauan: ["harga", "tinjauan", "ringkasan"],
} as const;

function keQueryString(filter: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [nama, nilai] of Object.entries(filter)) {
    if (nilai !== undefined && nilai !== "") q.set(nama, String(nilai));
  }
  return q.toString();
}

export function useDaftarPengajuan(filter: FilterPengajuan) {
  return useQuery({
    queryKey: kunci.daftar(filter),
    queryFn: () => panggilApi<PengajuanRingkasDto[]>(`/api/v1/harga/pengajuan?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
  });
}

export function useRingkasanPengajuan() {
  return useQuery({
    queryKey: kunci.ringkasan,
    queryFn: async () => (await panggilApi<RingkasanPengajuanDto>("/api/v1/harga/pengajuan/ringkasan")).data,
  });
}

export function useDetailPengajuan(id: number) {
  return useQuery({
    queryKey: kunci.detail(id),
    queryFn: async () => (await panggilApi<PengajuanDetailDto>(`/api/v1/harga/pengajuan/${id}`)).data,
  });
}

export function useBatchHarga(produkId: number | null) {
  return useQuery({
    queryKey: kunci.batch(produkId ?? 0),
    queryFn: async () => (await panggilApi<BatchHargaDto[]>(`/api/v1/batch?produkId=${produkId}`)).data,
    enabled: produkId !== null,
  });
}

export function useAjukanHarga() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputAjukanHarga) =>
      (await panggilApi<HasilAjukanHarga>("/api/v1/harga/pengajuan", { method: "POST", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["harga"] }),
  });
}

export function usePutuskanPengajuan(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ keputusan, input }: { keputusan: Keputusan; input: InputKeputusan }) =>
      (await panggilApi<HasilKeputusan>(`/api/v1/harga/pengajuan/${id}/${keputusan}`, { method: "POST", body: input }))
        .data,
    // Gagal karena sudah diputuskan (409) juga perlu memuat ulang supaya halaman menampilkan keputusan terbaru.
    onSettled: () => queryClient.invalidateQueries({ queryKey: kunci.pengajuan }),
  });
}

export function useDaftarTinjauan(filter: FilterTinjauanKlien) {
  return useQuery({
    queryKey: kunci.daftarTinjauan(filter),
    queryFn: () => panggilApi<TinjauanDto[]>(`/api/v1/harga/tinjauan?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
  });
}

/** Tinjauan khusus owner; `aktif: false` supaya halaman yang juga dibuka admin tidak memanggilnya (403). */
export function useRingkasanTinjauan(opsi: { aktif?: boolean } = {}) {
  return useQuery({
    queryKey: kunci.ringkasanTinjauan,
    queryFn: async () => (await panggilApi<RingkasanTinjauanDto>("/api/v1/harga/tinjauan/ringkasan")).data,
    enabled: opsi.aktif ?? true,
  });
}

export function useTandaiTinjauan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: InputTandaiTinjauan }) =>
      (await panggilApi<HasilTandaiTinjauan>(`/api/v1/harga/tinjauan/${id}`, { method: "PATCH", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.tinjauan }),
  });
}

/** Muat ulang data pengajuan saat ada pengajuan baru, keputusan, perubahan harga batch, atau koneksi pulih. */
export function useSegarkanPengajuanRealtime(): void {
  const queryClient = useQueryClient();
  const segarkan = () => queryClient.invalidateQueries({ queryKey: ["harga"] });
  useEventRealtime("pengajuan:baru", segarkan);
  useEventRealtime("pengajuan:diputuskan", segarkan);
  useEventRealtime("harga:berubah", segarkan);
  useSaatTersambungUlang(segarkan);
}

export function useSegarkanTinjauanRealtime(): void {
  const queryClient = useQueryClient();
  const segarkan = () => queryClient.invalidateQueries({ queryKey: kunci.tinjauan });
  useEventRealtime("tinjauan:baru", segarkan);
  useSaatTersambungUlang(segarkan);
}
