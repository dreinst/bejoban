"use server";

import { skemaSandiPengguna } from "@/features/pengguna/skema";
import { catatAktivitas } from "./log";
import { buatKodeReset, pakaiKodeReset } from "./reset-password";
import { hapusSesi, wajibAkses } from "./sesi";

type HasilReset = { error?: string; berhasil?: true; kode?: string } | null;
const usernameDari = (fd: FormData) => String(fd.get("username") ?? "").trim().toLowerCase();

export async function buatKode(_: HasilReset, fd: FormData): Promise<HasilReset> {
  const owner = await wajibAkses("/pengguna");
  const username = usernameDari(fd);
  const kode = await buatKodeReset(username);
  if (!kode) return { error: "Akun aktif tidak ditemukan." };
  await catatAktivitas(owner.uid, "buat_kode_reset", "pengguna", { username });
  return { kode };
}

export async function resetPassword(_: HasilReset, fd: FormData): Promise<HasilReset> {
  const sandiBaru = String(fd.get("password") ?? "");
  const { error } = skemaSandiPengguna.validate({ sandiBaru });
  if (error) return { error: error.message };
  if (sandiBaru !== String(fd.get("konfirmasi") ?? "")) return { error: "Konfirmasi kata sandi tidak cocok." };
  const uid = await pakaiKodeReset(usernameDari(fd), String(fd.get("kode") ?? "").trim(), sandiBaru);
  if (uid === null) return { error: "Nama pengguna atau kode tidak valid. Minta kode baru jika sudah kedaluwarsa." };
  await catatAktivitas(uid, "pakai_kode_reset", "pengguna");
  await hapusSesi();
  return { berhasil: true };
}
