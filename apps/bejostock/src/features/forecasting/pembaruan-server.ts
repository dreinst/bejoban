import "server-only";
import { db } from "@/lib/db";
import { GalatPrediksi } from "./jawaban-ai";
import { mintaPrediksi } from "./layanan-ai";
import { perbaruiPrediksi } from "./perbarui";

export async function jalankanPembaruan() {
  let durasiMs: number | null = null;
  try {
    const hasil = await perbaruiPrediksi(db, process.env.DATABASE_URL!, async (badan) => {
      const mulai = performance.now();
      try {
        return await mintaPrediksi(badan);
      } finally {
        durasiMs = Math.round(performance.now() - mulai);
      }
    });
    return { ok: true as const, ...hasil };
  } catch (e) {
    if (e instanceof GalatPrediksi) {
      const hulu = e.status === 502 || e.status === 504;
      return {
        ok: false as const, pesan: e.message, status: e.status,
        ...(hulu && { hulu: "layanan-ai" as const, durasiMs }),
      };
    }
    console.error("Pembaruan prediksi gagal", e);
    return { ok: false as const, pesan: "Pembaruan prediksi gagal. Coba lagi nanti.", status: 500 };
  }
}
