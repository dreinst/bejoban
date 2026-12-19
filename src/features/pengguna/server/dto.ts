import type { Sesi } from "@/features/auth/peran";
import type { PenggunaDto } from "../tipe";

export const PILIH_PENGGUNA = {
  id: true,
  username: true,
  nama: true,
  peran: true,
  cabangId: true,
  aktif: true,
  cabang: { select: { nama: true } },
} as const;

type BarisPengguna = {
  id: number;
  username: string;
  nama: string | null;
  peran: PenggunaDto["peran"];
  cabangId: number | null;
  aktif: boolean;
  cabang: { nama: string } | null;
};

export function kePenggunaDto(p: BarisPengguna, sesi: Pick<Sesi, "uid">): PenggunaDto {
  return {
    id: p.id,
    username: p.username,
    nama: p.nama,
    peran: p.peran,
    cabangId: p.cabangId,
    namaCabang: p.cabang?.nama ?? null,
    aktif: p.aktif,
    diriSendiri: p.id === sesi.uid,
  };
}
