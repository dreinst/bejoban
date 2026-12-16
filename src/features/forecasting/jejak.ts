import { catatAktivitas } from "@/features/auth/log";
import { db } from "@/lib/db";
import type { jalankanPembaruan } from "./pembaruan-server";

// Log wajib merujuk pengguna. Identitas nonaktif ini tidak mewakili owner dan tidak bisa masuk.
async function identitasJadwal() {
  const username = "sistem.jadwal.forecasting";
  const akun = await db.pengguna.upsert({
    where: { username },
    update: {},
    create: { username, peran: "admin", aktif: false, cabangId: null, passwordHash: "!" },
    select: { id: true, aktif: true, passwordHash: true },
  });
  if (akun.aktif || akun.passwordHash !== "!") throw new Error("Nama identitas jadwal sudah digunakan.");
  return akun.id;
}

export async function catatPembaruan(pelaku: number | "jadwal", hasil: Awaited<ReturnType<typeof jalankanPembaruan>>) {
  try {
    const penggunaId = pelaku === "jadwal" ? await identitasJadwal() : pelaku;
    await catatAktivitas(penggunaId, "perbarui_prediksi", "model_forecast", {
      pemicu: pelaku === "jadwal" ? "jadwal" : "owner",
      status: hasil.ok ? 200 : hasil.status,
      versi: hasil.ok ? hasil.versi : null,
      jumlahKodeDilewati: hasil.ok ? hasil.jumlahKodeDilewati : null,
    });
  } catch (e) {
    // Kegagalan pencatatan tidak mengubah hasil pembaruan.
    console.error("Gagal mencatat pembaruan prediksi", e);
  }
}
