"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pembatasMasuk } from "./batas-percobaan";
import { catatAktivitas } from "./log";
import { alasanTolakAkun, tujuanSesudahMasuk } from "./peran";
import { ambilSesi, hapusSesi, simpanSesi } from "./sesi";

export type HasilMasuk =
  | { jenis: "isian"; pesan: string; username: string }
  | { jenis: "salah"; sisa: number; username: string }
  | { jenis: "nonaktif"; username: string }
  | { jenis: "terkunci"; sampai: number; username: string }
  | null;

// Hash pembanding untuk username yang tidak ada, supaya waktu jawabnya sama dengan akun yang ada.
let hashPalsu: string | null = null;
const ambilHashPalsu = () => (hashPalsu ??= bcrypt.hashSync("bukan-sandi-siapa-pun", 10));

export async function masuk(_sebelum: HasilMasuk, form: FormData): Promise<HasilMasuk> {
  const username = String(form.get("username") ?? "").trim();
  const sandi = String(form.get("sandi") ?? "");
  const ke = String(form.get("ke") ?? "");
  if (!username || !sandi) return { jenis: "isian", pesan: "Isi username dan kata sandi.", username };

  // Kunci per username, huruf kecil semua, supaya "AdminBatu" dan "adminbatu" dihitung sama.
  const kunci = username.toLowerCase();
  const sampai = pembatasMasuk.terkunciSampai(kunci);
  if (sampai) return { jenis: "terkunci", sampai, username };

  const akun = await db.pengguna.findUnique({ where: { username } });
  const cocok = await bcrypt.compare(sandi, akun?.passwordHash ?? ambilHashPalsu());
  if (!akun || !cocok) {
    const hasil = pembatasMasuk.gagal(kunci);
    if (hasil.kunciSampai) return { jenis: "terkunci", sampai: hasil.kunciSampai, username };
    return { jenis: "salah", sisa: hasil.sisa, username };
  }
  // Status nonaktif hanya dibuka kepada yang tahu sandinya.
  const tolak = alasanTolakAkun(akun);
  if (tolak === "nonaktif") return { jenis: "nonaktif", username };
  if (tolak === "tanpa-cabang") {
    return { jenis: "isian", pesan: "Akun admin ini belum terhubung ke cabang. Hubungi owner.", username };
  }

  pembatasMasuk.berhasil(kunci);
  const cabangId = akun.peran === "owner" ? null : akun.cabangId;
  await simpanSesi({ uid: akun.id, peran: akun.peran, cabangId, sessionVersion: akun.sessionVersion });
  await catatAktivitas(akun.id, "masuk", "sesi");
  redirect(tujuanSesudahMasuk({ peran: akun.peran }, ke));
}

export async function keluar(): Promise<void> {
  const sesi = await ambilSesi();
  if (sesi) await catatAktivitas(sesi.uid, "keluar", "sesi");
  await hapusSesi();
  redirect("/masuk");
}
