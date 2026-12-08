"use client";

import { keepPreviousData, queryOptions, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DetailProdukDto, ProdukDto, SatuanProdukDto } from "@/features/produk/tipe";
import { panggilApi } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import type {
  BarangMasukRingkasDto,
  BarangMasukTersimpanDto,
  DetailBarangMasukDto,
  FilterBarangMasuk,
  InputBarangMasuk,
} from "./tipe";

const BATAS_HASIL_CARI = 20;

export const kunci = {
  barangMasuk: ["barang-masuk"],
  daftar: (filter: FilterBarangMasuk) => ["barang-masuk", "daftar", filter],
  detail: (id: number) => ["barang-masuk", "detail", id],
  cariProduk: (q: string) => ["barang-masuk", "cari-produk", q],
  produk: (id: number) => ["barang-masuk", "produk", id],
} as const;

function keQueryString(nilai: Record<string, unknown>): string {
  const q = new URLSearchParams();
  for (const [nama, isi] of Object.entries(nilai)) {
    if (isi === undefined || isi === "") continue;
    q.set(nama, isi instanceof Date ? isi.toISOString() : String(isi));
  }
  return q.toString();
}

export function useDaftarBarangMasuk(filter: FilterBarangMasuk) {
  return useQuery({
    queryKey: kunci.daftar(filter),
    queryFn: () => panggilApi<BarangMasukRingkasDto[]>(`/api/v1/barang-masuk?${keQueryString(filter)}`),
    placeholderData: keepPreviousData,
  });
}

export function useDetailBarangMasuk(id: number) {
  return useQuery({
    queryKey: kunci.detail(id),
    queryFn: async () => (await panggilApi<DetailBarangMasukDto>(`/api/v1/barang-masuk/${id}`)).data,
  });
}

/** Produk barang yang aktif untuk combobox. Produk jasa disaring karena tidak punya stok. */
export function useCariProdukBarang(q: string) {
  return useQuery({
    queryKey: kunci.cariProduk(q),
    queryFn: async () => {
      const query = keQueryString({ q: q.trim(), aktif: "true", per: BATAS_HASIL_CARI });
      const hasil = await panggilApi<ProdukDto[]>(`/api/v1/produk?${query}`);
      return hasil.data.filter((p) => p.kategori.tipe === "barang");
    },
    placeholderData: keepPreviousData,
  });
}

export type ProdukBaris = DetailProdukDto;

/** Nama, harga acuan, dan satuan aktif produk yang dipilih di satu baris. Dipakai baris form dan ringkasan. */
function opsiProdukBaris(produkId: number) {
  return queryOptions({
    queryKey: kunci.produk(produkId),
    queryFn: async (): Promise<ProdukBaris> => {
      const hasil = await panggilApi<DetailProdukDto>(`/api/v1/produk/${produkId}`);
      const satuan: SatuanProdukDto[] = hasil.data.satuan.filter((s) => s.aktif);
      return { ...hasil.data, satuan };
    },
  });
}

export function useProdukBaris(produkId: number | null) {
  return useQuery({ ...opsiProdukBaris(produkId ?? 0), enabled: produkId !== null });
}

/** Data produk untuk banyak baris sekaligus (biasanya sudah ada di cache dari baris form). */
export function useBanyakProdukBaris(produkId: number[]): Map<number, ProdukBaris> {
  return useQueries({
    queries: produkId.map((id) => opsiProdukBaris(id)),
    combine: (hasil) => {
      const peta = new Map<number, ProdukBaris>();
      for (const h of hasil) if (h.data) peta.set(h.data.id, h.data);
      return peta;
    },
  });
}

export function useSimpanBarangMasuk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputBarangMasuk) =>
      (await panggilApi<BarangMasukTersimpanDto>("/api/v1/barang-masuk", { method: "POST", body: input })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: kunci.barangMasuk });
      queryClient.invalidateQueries({ queryKey: ["produk"] });
    },
  });
}

/** Daftar dan detail dimuat ulang saat dokumen baru masuk dari perangkat lain, stok berubah, atau koneksi pulih. */
export function useSegarkanBarangMasukRealtime(): void {
  const queryClient = useQueryClient();
  useEventRealtime("barang-masuk:baru", () => {
    queryClient.invalidateQueries({ queryKey: kunci.barangMasuk });
  });
  useEventRealtime("pengajuan:diputuskan", () => {
    queryClient.invalidateQueries({ queryKey: kunci.barangMasuk });
  });
  useEventRealtime("stok:berubah", () => {
    queryClient.invalidateQueries({ queryKey: ["barang-masuk", "detail"] });
  });
  useSaatTersambungUlang(() => {
    queryClient.invalidateQueries({ queryKey: kunci.barangMasuk });
  });
}
