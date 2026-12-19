"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { panggilApi } from "@/lib/api-klien";
import type { InputPenggunaBaru, InputPenggunaUbah, InputSandiSendiri, PenggunaDto } from "./tipe";

export const kunci = { pengguna: ["pengguna"] } as const;

export function useDaftarPengguna() {
  return useQuery({
    queryKey: kunci.pengguna,
    queryFn: async () => (await panggilApi<PenggunaDto[]>("/api/v1/pengguna")).data,
  });
}

export function useBuatPengguna() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InputPenggunaBaru) =>
      (await panggilApi<PenggunaDto>("/api/v1/pengguna", { method: "POST", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.pengguna }),
  });
}

export function useUbahPengguna() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: InputPenggunaUbah & { id: number }) =>
      (await panggilApi<PenggunaDto>(`/api/v1/pengguna/${id}`, { method: "PATCH", body: input })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: kunci.pengguna }),
  });
}

export function useSandiPengguna() {
  return useMutation({
    mutationFn: async ({ id, sandiBaru }: { id: number; sandiBaru: string }) =>
      (await panggilApi<{ id: number }>(`/api/v1/pengguna/${id}/sandi`, { method: "PUT", body: { sandiBaru } })).data,
  });
}

export function useSandiSendiri() {
  return useMutation({
    mutationFn: async (input: InputSandiSendiri) =>
      (await panggilApi<{ id: number }>("/api/v1/akun/sandi", { method: "PUT", body: input })).data,
  });
}
