import "server-only";
import bcrypt from "bcryptjs";
import { KUNCI_MS, pembatasMasuk } from "@/features/auth/batas-percobaan";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import { apakahPelanggaran, cabangUntukPeran, cekGantiSandiOleh, cekPerubahanAkun, type Pelanggaran } from "../aturan";
import type { InputPenggunaBaru, InputPenggunaUbah, InputSandiSendiri, PenggunaDto } from "../tipe";
import { kePenggunaDto, PILIH_PENGGUNA } from "./query";

type Tx = Prisma.TransactionClient;

/** Sama dengan seed. */
const BIAYA_BCRYPT = 10;

const PESAN_TERKUNCI = `Terlalu banyak percobaan salah. Coba lagi ${KUNCI_MS / 60_000} menit lagi.`;

const USERNAME_DIPAKAI = { username: "Username sudah dipakai" };

function galatAturan(p: Pelanggaran): GalatApi {
  return new GalatApi(422, "VALIDASI", p.pesan, { [p.kolom]: p.pesan });
}

function tidakDitemukan(): GalatApi {
  return new GalatApi(404, "TIDAK_DITEMUKAN", "Pengguna tidak ditemukan.");
}

function apakahGalatUnik(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

/** Log ditulis di transaksi yang sama dengan perubahannya. Sandi dan hash tidak pernah ikut dicatat. */
async function catatLog(tx: Tx, pelakuId: number, aksi: string, detail: Prisma.InputJsonObject): Promise<void> {
  await tx.logAktivitas.create({ data: { penggunaId: pelakuId, aksi, entitas: "pengguna", detail } });
}

export async function buatPengguna(sesi: Sesi, input: InputPenggunaBaru): Promise<PenggunaDto> {
  const cabang = cabangUntukPeran(input.peran, input.cabangId);
  if (apakahPelanggaran(cabang)) throw galatAturan(cabang);
  if (cabang.cabangId !== null) {
    const ada = await db.cabang.findUnique({ where: { id: cabang.cabangId }, select: { id: true } });
    if (!ada) throw galatAturan({ kolom: "cabangId", pesan: "Cabang tidak ditemukan" });
  }
  // Kolasi kolom username tidak peka huruf besar, jadi pencarian ini juga menangkap "Rina" vs "rina".
  const sama = await db.pengguna.findUnique({ where: { username: input.username }, select: { id: true } });
  if (sama) throw new GalatApi(409, "KONFLIK", "Username sudah dipakai.", USERNAME_DIPAKAI);

  const passwordHash = await bcrypt.hash(input.sandi, BIAYA_BCRYPT);
  try {
    const baru = await db.$transaction(async (tx) => {
      const p = await tx.pengguna.create({
        data: { username: input.username, nama: input.nama, peran: input.peran, cabangId: cabang.cabangId, passwordHash },
        select: PILIH_PENGGUNA,
      });
      await catatLog(tx, sesi.uid, "pengguna_dibuat", {
        id: p.id,
        username: p.username,
        nama: p.nama,
        peran: p.peran,
        cabangId: p.cabangId,
      });
      return p;
    });
    return kePenggunaDto(baru, sesi);
  } catch (e) {
    // Dua owner menambah username yang sama bersamaan: yang kedua kena UNIQUE.
    if (apakahGalatUnik(e)) throw new GalatApi(409, "KONFLIK", "Username sudah dipakai.", USERNAME_DIPAKAI);
    throw e;
  }
}

/**
 * Kunci semua baris owner aktif lalu baris akun yang diubah, supaya dua owner yang saling menonaktifkan
 * bersamaan tidak sama-sama lolos cek "owner aktif terakhir". Urutan kunci selalu sama untuk menghindari deadlock.
 */
async function kunciOwnerDanAkun(tx: Tx, id: number): Promise<number[]> {
  const owner = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM pengguna WHERE peran = 'owner' AND aktif = 1 ORDER BY id FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM pengguna WHERE id = ${id} FOR UPDATE`;
  return owner.map((o) => Number(o.id));
}

function aksiLogUbah(input: InputPenggunaUbah, aktifLama: boolean, aktifBaru: boolean): string {
  const hanyaStatus = Object.keys(input).every((k) => k === "aktif");
  if (hanyaStatus && aktifLama !== aktifBaru) return aktifBaru ? "pengguna_diaktifkan" : "pengguna_dinonaktifkan";
  return "pengguna_diubah";
}

export async function ubahPengguna(sesi: Sesi, id: number, input: InputPenggunaUbah): Promise<PenggunaDto> {
  const hasil = await db.$transaction(async (tx) => {
    const ownerAktif = await kunciOwnerDanAkun(tx, id);
    const lama = await tx.pengguna.findUnique({ where: { id }, select: PILIH_PENGGUNA });
    if (!lama) throw tidakDitemukan();

    const peran = input.peran ?? lama.peran;
    const aktif = input.aktif ?? lama.aktif;
    // Cabang lama dipakai kalau tidak dikirim, sehingga owner yang diturunkan jadi admin tetap wajib memilih cabang.
    const cabang = cabangUntukPeran(peran, input.cabangId === undefined ? lama.cabangId : input.cabangId);
    if (apakahPelanggaran(cabang)) throw galatAturan(cabang);
    if (cabang.cabangId !== null && cabang.cabangId !== lama.cabangId) {
      const ada = await tx.cabang.findUnique({ where: { id: cabang.cabangId }, select: { id: true } });
      if (!ada) throw galatAturan({ kolom: "cabangId", pesan: "Cabang tidak ditemukan" });
    }
    const ownerAktifLain = ownerAktif.filter((o) => o !== id).length;
    const pelanggaran = cekPerubahanAkun(sesi.uid, lama, { peran, aktif }, ownerAktifLain);
    if (pelanggaran) throw galatAturan(pelanggaran);

    const baru = await tx.pengguna.update({
      where: { id },
      data: { nama: input.nama, peran, aktif, cabangId: cabang.cabangId },
      select: PILIH_PENGGUNA,
    });
    const ringkas = (p: typeof lama) => ({ nama: p.nama, peran: p.peran, cabangId: p.cabangId, aktif: p.aktif });
    await catatLog(tx, sesi.uid, aksiLogUbah(input, lama.aktif, baru.aktif), {
      id,
      username: baru.username,
      sebelum: ringkas(lama),
      sesudah: ringkas(baru),
    });
    return baru;
  });
  return kePenggunaDto(hasil, sesi);
}

/** Owner mengganti sandi akun lain tanpa sandi lama (misalnya admin lupa sandi). */
export async function gantiSandiPengguna(sesi: Sesi, id: number, sandiBaru: string): Promise<void> {
  const pelanggaran = cekGantiSandiOleh(sesi.uid, id);
  if (pelanggaran) throw galatAturan(pelanggaran);
  const target = await db.pengguna.findUnique({ where: { id }, select: { id: true, username: true } });
  if (!target) throw tidakDitemukan();
  const passwordHash = await bcrypt.hash(sandiBaru, BIAYA_BCRYPT);
  await db.$transaction(async (tx) => {
    await tx.pengguna.update({ where: { id }, data: { passwordHash } });
    await catatLog(tx, sesi.uid, "sandi_direset", { id, username: target.username });
  });
}

/** Semua peran boleh mengganti sandinya sendiri, asal sandi lamanya benar. */
export async function gantiSandiSendiri(sesi: Sesi, input: InputSandiSendiri): Promise<void> {
  // Batas salah sandi lama memakai pembatas yang sama dengan form masuk, dengan kunci terpisah per akun.
  const kunci = `ganti-sandi:${sesi.uid}`;
  if (pembatasMasuk.terkunciSampai(kunci)) throw galatAturan({ kolom: "sandiLama", pesan: PESAN_TERKUNCI });
  const akun = await db.pengguna.findUnique({ where: { id: sesi.uid }, select: { passwordHash: true } });
  if (!akun) throw tidakDitemukan();
  if (!(await bcrypt.compare(input.sandiLama, akun.passwordHash))) {
    const { kunciSampai } = pembatasMasuk.gagal(kunci);
    throw galatAturan({ kolom: "sandiLama", pesan: kunciSampai ? PESAN_TERKUNCI : "Kata sandi lama salah" });
  }
  pembatasMasuk.berhasil(kunci);
  const passwordHash = await bcrypt.hash(input.sandiBaru, BIAYA_BCRYPT);
  await db.$transaction(async (tx) => {
    await tx.pengguna.update({ where: { id: sesi.uid }, data: { passwordHash } });
    await catatLog(tx, sesi.uid, "sandi_diganti", { id: sesi.uid, username: sesi.username });
  });
}
