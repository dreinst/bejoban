"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { panggilApi } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import type {
  FilterOpname,
  HasilAksiOpname,
  HasilMuatProduk,
  HasilSimpanItem,
  InputItemOpname,
  InputKembalikan,
  InputMuatProduk,
  OpnameDetailDto,
  OpnameRingkasDto,
} from "./tipe";

export const kunci = {
  semua: ["opname"],
  daftar: (filter: FilterOpname) => ["opname", "daftar", filter],
  detail: (id: number) => ["opname", "detail", id],
} as const;

function keQueryString(filter: FilterOpname): string {
  const q = new URLSearchParams();
  for (const [nama, nilai] of Object.entries(filter)) {
    if (nilai !== undefined) q.set(nama, String(nilai));
  }
  return q.toString();
}

export function useDaftarOpname(filter: FilterOpname, aktif: boolean = true) {
  return useQuery({
    queryKey: kunci.daftar(filter),
    enabled: aktif,
    queryFn: () => panggilApi<OpnameRingkasDto[]>(`/api/v1/opname?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
  });
}

/**
 * Opname terbuka (DRAFT atau SUBMITTED) cabang admin. Hanya boleh ada satu, dan opname terbuka selalu yang paling
 * baru dibuat, jadi cukup melihat satu baris teratas daftar tanpa saringan. Owner tidak memakainya (`aktif` false).
 */
export function useOpnameTerbuka(aktif: boolean = true) {
  const terbaru = useDaftarOpname({ per: 1 }, aktif);
  const baris = terbaru.data?.data[0];
  const terbuka = baris && baris.status !== "FINALIZED" ? baris : null;
  return { ...terbaru, terbuka };
}

export function useDetailOpname(id: number) {
  return useQuery({
    queryKey: kunci.detail(id),
    queryFn: async () => (await panggilApi<OpnameDetailDto>(`/api/v1/opname/${id}`)).data,
  });
}

function useSegarkanSetelah() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: kunci.semua });
}

export function useBuatOpname() {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async () => (await panggilApi<HasilAksiOpname>("/api/v1/opname", { method: "POST", body: {} })).data,
    onSettled: segarkan,
  });
}

export function useMuatProduk(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async (input: InputMuatProduk) =>
      (await panggilApi<HasilMuatProduk>(`/api/v1/opname/${id}/muat`, { method: "POST", body: input })).data,
    onSuccess: segarkan,
  });
}

export function useSimpanItem(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async (baris: InputItemOpname[]) =>
      (await panggilApi<HasilSimpanItem>(`/api/v1/opname/${id}/item`, { method: "PUT", body: { baris } })).data,
    onSuccess: segarkan,
  });
}

export function useHapusItem(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async (produkId: number) =>
      (await panggilApi<{ produkId: number }>(`/api/v1/opname/${id}/item/${produkId}`, { method: "DELETE" })).data,
    onSuccess: segarkan,
  });
}

/** Kirim, kembalikan, dan finalisasi. Gagal karena status sudah berubah (409) juga memuat ulang halaman. */
export function useKirimOpname(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async () => (await panggilApi<HasilAksiOpname>(`/api/v1/opname/${id}/kirim`, { method: "POST" })).data,
    onSettled: segarkan,
  });
}

export function useKembalikanOpname(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async (input: InputKembalikan) =>
      (await panggilApi<HasilAksiOpname>(`/api/v1/opname/${id}/kembalikan`, { method: "POST", body: input })).data,
    onSettled: segarkan,
  });
}

export function useFinalisasiOpname(id: number) {
  const segarkan = useSegarkanSetelah();
  return useMutation({
    mutationFn: async () =>
      (await panggilApi<HasilAksiOpname>(`/api/v1/opname/${id}/finalisasi`, { method: "POST" })).data,
    onSettled: segarkan,
  });
}

/** Muat ulang data opname saat ada opname dikirim atau diputuskan, atau koneksi pulih. */
export function useSegarkanOpnameRealtime(): void {
  const segarkan = useSegarkanSetelah();
  useEventRealtime("opname:dikirim", segarkan);
  useEventRealtime("opname:diputuskan", segarkan);
  useSaatTersambungUlang(segarkan);
}
