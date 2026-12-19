import "server-only";
import { KUNCI_MS, pembatasMasuk } from "@/features/auth/batas-percobaan";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { InputPenggunaBaru, InputPenggunaUbah, InputSandiSendiri, PenggunaDto } from "../tipe";
import {
  buatPenggunaTx,
  galatAturan,
  galatUsernameDipakai,
  gantiSandiPenggunaTx,
  gantiSandiSendiriTx,
  ubahPenggunaTx,
} from "./pengguna-tx";

const PESAN_TERKUNCI = `Terlalu banyak percobaan salah. Coba lagi ${KUNCI_MS / 60_000} menit lagi.`;

function apakahGalatUnik(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

export async function buatPengguna(sesi: Sesi, input: InputPenggunaBaru): Promise<PenggunaDto> {
  try {
    return await db.$transaction((tx) => buatPenggunaTx(tx, sesi, input));
  } catch (e) {
    // Dua owner menambah username yang sama bersamaan: yang kedua kena UNIQUE.
    if (apakahGalatUnik(e)) throw galatUsernameDipakai();
    throw e;
  }
}

export async function ubahPengguna(sesi: Sesi, id: number, input: InputPenggunaUbah): Promise<PenggunaDto> {
  return db.$transaction((tx) => ubahPenggunaTx(tx, sesi, id, input));
}

export async function gantiSandiPengguna(sesi: Sesi, id: number, sandiBaru: string): Promise<void> {
  await db.$transaction((tx) => gantiSandiPenggunaTx(tx, sesi, id, sandiBaru));
}

/** Salah sandi lama dibatasi dengan pembatas form masuk, memakai kunci terpisah per akun. */
export async function gantiSandiSendiri(sesi: Sesi, input: InputSandiSendiri): Promise<void> {
  const kunci = `ganti-sandi:${sesi.uid}`;
  if (pembatasMasuk.terkunciSampai(kunci)) throw galatAturan({ kolom: "sandiLama", pesan: PESAN_TERKUNCI });
  const berhasil = await db.$transaction((tx) => gantiSandiSendiriTx(tx, sesi, input));
  if (!berhasil) {
    const { kunciSampai } = pembatasMasuk.gagal(kunci);
    throw galatAturan({ kolom: "sandiLama", pesan: kunciSampai ? PESAN_TERKUNCI : "Kata sandi lama salah" });
  }
  pembatasMasuk.berhasil(kunci);
}
