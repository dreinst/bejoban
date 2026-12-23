"use server";

import { refresh } from "next/cache";
import { ubahStatusTerbaru } from "./rekomendasi-terbaru";
import { ringkasanPembaruan } from "./jejak";
import { jalankanPembaruan } from "./pembaruan-server";
import type { StatusRekomendasi } from "@/generated/prisma/client";
import { catatGalatHttp } from "@/features/log/server/catat-galat";
import { catatAktivitas } from "@/features/auth/log";
import { bolehKelolaForecasting } from "@/features/auth/peran";
import { GalatAkses, wajibAksi } from "@/features/auth/sesi";
import { db } from "@/lib/db";

const STATUS_BOLEH: StatusRekomendasi[] = ["baru", "diketahui", "dipesan", "diabaikan"];

export type HasilUbahStatus = { ok: true } | { ok: false; pesan: string };

/** Owner menandai rekomendasi sudah diketahui, sudah dipesan, atau diabaikan. Tercatat di log aktivitas. */
export async function ubahStatusRekomendasi(id: number, status: StatusRekomendasi): Promise<HasilUbahStatus> {
  try {
    const sesi = await wajibAksi(bolehKelolaForecasting, "ubah status rekomendasi restock");
    if (!Number.isInteger(id) || !STATUS_BOLEH.includes(status)) return { ok: false, pesan: "Permintaan tidak valid." };
    const lama = await ubahStatusTerbaru(db, id, status);
    if (!lama) return { ok: false, pesan: "Rekomendasi sudah diperbarui. Muat ulang halaman untuk melihat saran terbaru." };
    await catatAktivitas(sesi.uid, "ubah_status_rekomendasi", "rekomendasi_restock", { id, dari: lama.status, ke: status });
    return { ok: true };
  } catch (e) {
    if (e instanceof GalatAkses) return { ok: false, pesan: e.message };
    throw e;
  }
}

export async function perbaruiDariOwner() {
  try {
    const sesi = await wajibAksi(bolehKelolaForecasting, "memperbarui prediksi");
    const hasil = await jalankanPembaruan();
    await catatAktivitas(sesi.uid, "perbarui_prediksi", "model_forecast", {
      pemicu: "owner", ...ringkasanPembaruan(hasil),
    });
    if (hasil.ok) {
      refresh();
      return hasil;
    }
    // Tombol Owner memakai aksi server sehingga tidak melewati pembungkus rute jadwal.
    if (hasil.hulu) {
      await catatGalatHttp({
        penggunaId: sesi.uid, cabangId: sesi.cabangId, ip: null,
        metode: "POST", jalur: "/forecasting", kode: "GALAT", status: hasil.status,
        pesan: hasil.pesan, hulu: hasil.hulu, durasiMs: hasil.durasiMs ?? null,
      });
    }
    return { ok: false as const, status: hasil.status, pesan: hasil.pesan };
  } catch (e) {
    if (e instanceof GalatAkses) return { ok: false as const, pesan: e.message };
    throw e;
  }
}
