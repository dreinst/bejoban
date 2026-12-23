"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { panggilApi } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import type {
  BarisSatuanProduk,
  DetailProdukDto,
  FilterProduk,
  InputKategoriBaru,
  InputKategoriUbah,
  InputProdukBaru,
  InputProdukUbah,
  KategoriDto,
  KodeBerikutnyaDto,
  ProdukDto,
  SatuanMasterDto,
  SatuanProdukDto,
} from "./tipe";

export const kunci = {
  produk: ["produk"],
  daftarProduk: (filter: FilterProduk) => ["produk", "daftar", filter],
  detailProduk: (id: number) => ["produk", "detail", id],
  kodeBerikutnya: (kategoriId: number | null) => ["produk", "kode-berikutnya", kategoriId],
  kategori: ["kategori"],
  daftarKategori: (aktif?: boolean) => ["kategori", aktif ?? "semua"],
  satuan: ["satuan"],
} as const;

function keQueryString(filter: FilterProduk): string {
  const q = new URLSearchParams();
  for (const [nama, nilai] of Object.entries(filter)) {
    if (nilai !== undefined && nilai !== "") q.set(nama, String(nilai));
  }
  return q.toString();
}

// ---------------------------------------------------------------------------
// Baca
// ---------------------------------------------------------------------------

export function useDaftarProduk(filter: FilterProduk) {
  return useQuery({
    queryKey: kunci.daftarProduk(filter),
    queryFn: () => panggilApi<ProdukDto[]>(`/api/v1/produk?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
  });
}

export function useDetailProduk(id: number) {
  return useQuery({
    queryKey: kunci.detailProduk(id),
    queryFn: async () => (await panggilApi<DetailProdukDto>(`/api/v1/produk/${id}`)).data,
  });
}

export function useKodeBerikutnya(kategoriId: number | null) {
  return useQuery({
    queryKey: kunci.kodeBerikutnya(kategoriId),
    queryFn: async () =>
      (await panggilApi<KodeBerikutnyaDto>(`/api/v1/produk/kode-berikutnya?kategoriId=${kategoriId}`)).data,
    enabled: kategoriId !== null,
  });
}

export function useDaftarKategori(aktif?: boolean) {
  const query = aktif === undefined ? "" : `?aktif=${aktif}`;
  return useQuery({
    queryKey: kunci.daftarKategori(aktif),
    queryFn: async () => (await panggilApi<KategoriDto[]>(`/api/v1/kategori${query}`)).data,
  });
}

export function useSatuanMaster() {
  return useQuery({
    queryKey: kunci.satuan,
    queryFn: async () => (await panggilApi<SatuanMasterDto[]>("/api/v1/satuan")).data,
  });
}

// ---------------------------------------------------------------------------
// Tulis
// ---------------------------------------------------------------------------

type ProdukTersimpan = { id: number; kode: string; nama: string };

export function useBuatProduk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputProdukBaru) =>
      (await panggilApi<ProdukTersimpan>("/api/v1/produk", { method: "POST", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.produk }),
  });
}

export function useUbahProduk(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputProdukUbah) =>
      (await panggilApi<ProdukTersimpan>(`/api/v1/produk/${id}`, { method: "PATCH", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.produk }),
  });
}

export function useSimpanSatuanProduk(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (daftar: BarisSatuanProduk[]) =>
      (await panggilApi<SatuanProdukDto[]>(`/api/v1/produk/${id}/satuan`, { method: "PUT", body: daftar })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.produk }),
  });
}

export function useBuatKategori() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputKategoriBaru) =>
      (await panggilApi<KategoriDto>("/api/v1/kategori", { method: "POST", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.kategori }),
  });
}

export function useUbahKategori() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: InputKategoriUbah & { id: number }) =>
      (await panggilApi<KategoriDto>(`/api/v1/kategori/${id}`, { method: "PATCH", body: input })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: kunci.kategori });
      queryClient.invalidateQueries({ queryKey: kunci.produk });
    },
  });
}

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

/** Muat ulang data master saat ada perubahan dari pengguna lain, stok berubah, atau koneksi pulih. */
export function useSegarkanMasterRealtime(): void {
  const queryClient = useQueryClient();
  useEventRealtime("master:berubah", (data) => {
    if (data.entitas === "kategori") queryClient.invalidateQueries({ queryKey: kunci.kategori });
    if (data.entitas === "satuan") queryClient.invalidateQueries({ queryKey: kunci.satuan });
    queryClient.invalidateQueries({ queryKey: kunci.produk });
  });
  useEventRealtime("stok:berubah", () => {
    queryClient.invalidateQueries({ queryKey: kunci.produk });
  });
  useSaatTersambungUlang(() => {
    queryClient.invalidateQueries();
  });
}
