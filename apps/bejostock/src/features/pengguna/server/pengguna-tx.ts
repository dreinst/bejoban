/**
 * Perubahan akun di dalam transaksi. Dipisah dari aksi.ts (tanpa "server-only" dan tanpa klien db global)
 * supaya bisa diuji langsung terhadap MySQL uji, mengikuti pola *-tx.ts fitur lain.
 */
import bcrypt from "bcryptjs";
import type { Sesi } from "@/features/auth/peran";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import { apakahPelanggaran, cabangUntukPeran, cekGantiSandiOleh, cekPerubahanAkun, type Pelanggaran } from "../aturan";
import type { InputPenggunaBaru, InputPenggunaUbah, InputSandiSendiri, PenggunaDto } from "../tipe";
import { kePenggunaDto, PILIH_PENGGUNA } from "./dto";

type Tx = Prisma.TransactionClient;
type Pelaku = Pick<Sesi, "uid" | "username">;

/** Sama dengan seed. */
const BIAYA_BCRYPT = 10;

export const PESAN_USERNAME_DIPAKAI = "Username sudah dipakai.";

export function galatUsernameDipakai(): GalatApi {
  return new GalatApi(409, "KONFLIK", PESAN_USERNAME_DIPAKAI, { username: "Username sudah dipakai" });
}

export function galatAturan(p: Pelanggaran): GalatApi {
  return new GalatApi(422, "VALIDASI", p.pesan, { [p.kolom]: p.pesan });
}

function tidakDitemukan(): GalatApi {
  return new GalatApi(404, "TIDAK_DITEMUKAN", "Pengguna tidak ditemukan.");
}

/** Log ditulis di transaksi yang sama dengan perubahannya. Sandi dan hash tidak pernah ikut dicatat. */
async function catatLog(tx: Tx, pelakuId: number, aksi: string, detail: Prisma.InputJsonObject): Promise<void> {
  await tx.logAktivitas.create({ data: { penggunaId: pelakuId, aksi, entitas: "pengguna", detail } });
}

async function pastikanCabangAda(tx: Tx, cabangId: number): Promise<void> {
  const ada = await tx.cabang.findUnique({ where: { id: cabangId }, select: { id: true } });
  if (!ada) throw galatAturan({ kolom: "cabangId", pesan: "Cabang tidak ditemukan" });
}

export async function buatPenggunaTx(tx: Tx, pelaku: Pelaku, input: InputPenggunaBaru): Promise<PenggunaDto> {
  const cabang = cabangUntukPeran(input.peran, input.cabangId);
  if (apakahPelanggaran(cabang)) throw galatAturan(cabang);
  if (cabang.cabangId !== null) await pastikanCabangAda(tx, cabang.cabangId);
  // Kolasi kolom username tidak peka huruf besar, jadi pencarian ini juga menangkap "Rina" vs "rina".
  // Dua permintaan bersamaan yang sama-sama lolos cek ini ditolak UNIQUE (P2002) dan diubah aksi.ts jadi 409.
  const sama = await tx.pengguna.findUnique({ where: { username: input.username }, select: { id: true } });
  if (sama) throw galatUsernameDipakai();

  const passwordHash = await bcrypt.hash(input.sandi, BIAYA_BCRYPT);
  const p = await tx.pengguna.create({
    data: { username: input.username, nama: input.nama, peran: input.peran, cabangId: cabang.cabangId, passwordHash },
    select: PILIH_PENGGUNA,
  });
  await catatLog(tx, pelaku.uid, "pengguna_dibuat", {
    id: p.id,
    username: p.username,
    nama: p.nama,
    peran: p.peran,
    cabangId: p.cabangId,
  });
  return kePenggunaDto(p, pelaku);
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

export async function ubahPenggunaTx(
  tx: Tx,
  pelaku: Pelaku,
  id: number,
  input: InputPenggunaUbah,
): Promise<PenggunaDto> {
  const ownerAktif = await kunciOwnerDanAkun(tx, id);
  const lama = await tx.pengguna.findUnique({ where: { id }, select: PILIH_PENGGUNA });
  if (!lama) throw tidakDitemukan();

  const peran = input.peran ?? lama.peran;
  const aktif = input.aktif ?? lama.aktif;
  // Cabang lama dipakai kalau tidak dikirim, sehingga owner yang diturunkan jadi admin tetap wajib memilih cabang.
  const cabang = cabangUntukPeran(peran, input.cabangId === undefined ? lama.cabangId : input.cabangId);
  if (apakahPelanggaran(cabang)) throw galatAturan(cabang);
  if (cabang.cabangId !== null && cabang.cabangId !== lama.cabangId) await pastikanCabangAda(tx, cabang.cabangId);
  const ownerAktifLain = ownerAktif.filter((o) => o !== id).length;
  const pelanggaran = cekPerubahanAkun(pelaku.uid, lama, { peran, aktif }, ownerAktifLain);
  if (pelanggaran) throw galatAturan(pelanggaran);

  const baru = await tx.pengguna.update({
    where: { id },
    data: { nama: input.nama, peran, aktif, cabangId: cabang.cabangId },
    select: PILIH_PENGGUNA,
  });
  const ringkas = (p: typeof lama) => ({ nama: p.nama, peran: p.peran, cabangId: p.cabangId, aktif: p.aktif });
  await catatLog(tx, pelaku.uid, aksiLogUbah(input, lama.aktif, baru.aktif), {
    id,
    username: baru.username,
    sebelum: ringkas(lama),
    sesudah: ringkas(baru),
  });
  return kePenggunaDto(baru, pelaku);
}

/** Owner mengganti sandi akun lain tanpa sandi lama (misalnya admin lupa sandi). */
export async function gantiSandiPenggunaTx(tx: Tx, pelaku: Pelaku, id: number, sandiBaru: string): Promise<void> {
  const pelanggaran = cekGantiSandiOleh(pelaku.uid, id);
  if (pelanggaran) throw galatAturan(pelanggaran);
  const target = await tx.pengguna.findUnique({ where: { id }, select: { id: true, username: true } });
  if (!target) throw tidakDitemukan();
  const passwordHash = await bcrypt.hash(sandiBaru, BIAYA_BCRYPT);
  await tx.pengguna.update({
    where: { id },
    data: { passwordHash, resetCodeHash: null, resetExpiresAt: null, sessionVersion: { increment: 1 } },
  });
  await catatLog(tx, pelaku.uid, "sandi_direset", { id, username: target.username });
}

/** Ganti sandi sendiri. Mengembalikan false (tanpa mengubah apa pun) kalau sandi lama salah. */
export async function gantiSandiSendiriTx(tx: Tx, pelaku: Pelaku, input: InputSandiSendiri): Promise<boolean> {
  const akun = await tx.pengguna.findUnique({ where: { id: pelaku.uid }, select: { passwordHash: true } });
  if (!akun) throw tidakDitemukan();
  if (!(await bcrypt.compare(input.sandiLama, akun.passwordHash))) return false;
  const passwordHash = await bcrypt.hash(input.sandiBaru, BIAYA_BCRYPT);
  const ubah = await tx.pengguna.updateMany({
    where: { id: pelaku.uid, passwordHash: akun.passwordHash, aktif: true },
    data: { passwordHash, resetCodeHash: null, resetExpiresAt: null },
  });
  if (!ubah.count) return false;
  await catatLog(tx, pelaku.uid, "sandi_diganti", { id: pelaku.uid, username: pelaku.username });
  return true;
}
