import "server-only";
import { bacaKesehatan, bacaModel, GalatPrediksi, pesanDitolak, tidakValid } from "./jawaban-ai";
import type { Permintaan } from "./permintaan-ai";

async function panggil(jalur: string, badan?: Permintaan): Promise<unknown> {
  const { AI_URL, AI_API_KEY } = process.env;
  if (!AI_URL || !AI_API_KEY) throw new GalatPrediksi("Alamat atau kunci layanan AI belum diatur.", 503);
  const batas = AbortSignal.timeout(120_000);
  try {
    const res = await fetch(`${AI_URL.replace(/\/$/, "")}/v1/${jalur}`, {
      method: badan ? "POST" : "GET",
      headers: { "X-Api-Key": AI_API_KEY, ...(badan && { "Content-Type": "application/json" }) },
      body: badan && JSON.stringify(badan),
      signal: batas, cache: "no-store", redirect: "error",
    });
    if (res.status === 401) throw new GalatPrediksi("Kunci layanan AI ditolak. Periksa AI_API_KEY.");
    if (res.status === 400 || res.status === 422) {
      const isi = await res.json().catch(() => null);
      if (batas.aborted) throw batas.reason;
      throw new GalatPrediksi(pesanDitolak(isi));
    }
    if (res.status !== 200) throw new GalatPrediksi("Layanan AI sedang bermasalah. Coba lagi nanti.");
    return await res.json();
  } catch (e) {
    if (e instanceof GalatPrediksi) throw e;
    if (batas.aborted || (e instanceof Error && e.name === "TimeoutError")) throw new GalatPrediksi("Layanan AI tidak menjawab dalam 120 detik.", 504);
    if (e instanceof SyntaxError) tidakValid();
    throw new GalatPrediksi("Layanan AI tidak dapat dihubungi. Coba lagi nanti.", 502);
  }
}

export async function mintaPrediksi(badan: Permintaan) {
  const versi = bacaKesehatan(await panggil("kesehatan"));
  const model = bacaModel(await panggil("model"), versi);
  const jawaban = await panggil("prediksi", badan);
  return { model, jawaban };
}
