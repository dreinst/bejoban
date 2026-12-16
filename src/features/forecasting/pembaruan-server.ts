import "server-only";
import { db } from "@/lib/db";
import { GalatPrediksi } from "./jawaban-ai";
import { mintaPrediksi } from "./layanan-ai";
import { perbaruiPrediksi } from "./perbarui";

export async function jalankanPembaruan() {
  try {
    const hasil = await perbaruiPrediksi(db, process.env.DATABASE_URL!, mintaPrediksi);
    return { ok: true as const, ...hasil };
  } catch (e) {
    if (e instanceof GalatPrediksi) return { ok: false as const, pesan: e.message, status: e.status };
    console.error("Pembaruan prediksi gagal", e);
    return { ok: false as const, pesan: "Pembaruan prediksi gagal. Coba lagi nanti.", status: 500 };
  }
}
