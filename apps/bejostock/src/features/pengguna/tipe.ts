import type { Peran } from "@/features/auth/peran";

export type PenggunaDto = {
  id: number;
  username: string;
  /** Kosong untuk akun lama yang belum diberi nama; tampilkan lewat `namaTampil`. */
  nama: string | null;
  peran: Peran;
  cabangId: number | null;
  namaCabang: string | null;
  aktif: boolean;
  /** true untuk akun owner yang sedang membuka halaman, supaya tombol yang dilarang bisa disembunyikan. */
  diriSendiri: boolean;
};

export type CabangPilihan = { id: number; nama: string };

export type InputPenggunaBaru = {
  nama: string;
  username: string;
  peran: Peran;
  cabangId: number | null;
  sandi: string;
};

export type InputPenggunaUbah = {
  nama?: string;
  peran?: Peran;
  cabangId?: number | null;
  aktif?: boolean;
};

export type InputSandiPengguna = { sandiBaru: string };

export type InputSandiSendiri = { sandiLama: string; sandiBaru: string };
