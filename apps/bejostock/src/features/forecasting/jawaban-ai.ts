import Joi from "joi";
import { tambahHari } from "./hitung";
import { HORIZON, kunci, type Pasangan, type Permintaan } from "./permintaan-ai";

export type ModelAi = {
  versi_model: string;
  dilatih_pada: string;
  horizon_minggu: number;
  interval: number;
  metrik: { wape: number; mape: number; wape_baseline: number };
  catatan: string;
};

export type Jawaban = {
  versi_model: string;
  prediksi: (Pasangan & { minggu: string; prediksi: number; batas_bawah: number; batas_atas: number })[];
  rekomendasi: (Pasangan & {
    prediksi_kebutuhan: number; saran_jumlah: number; saran_tanggal: string; rata_mingguan: number;
    lead_time_hari: number; safety_stock: number; penjelasan: string;
    // Opsional: layanan lama tidak mengirimnya.
    penjelasan_sumber?: "gemini" | "templat";
  })[];
  peringatan: string[];
};

export class GalatPrediksi extends Error {
  constructor(pesan: string, readonly status = 502) {
    super(pesan);
  }
}

// Kode galat 422 dari layanan yang alasannya aman dan berguna untuk owner. Kode lain menandakan data
// kiriman back-end yang salah, jadi cukup pesan umum.
const ALASAN_DITOLAK: Record<string, string> = {
  belum_ada_penjualan: "Belum ada penjualan yang tercatat.",
  riwayat_kosong: "Belum ada penjualan yang tercatat.",
};

/** Pesan untuk jawaban 400 atau 422. Hanya kode yang dikenal yang diterjemahkan, teks layanan tidak diteruskan. */
export function pesanDitolak(badan: unknown): string {
  const kode = (badan as { galat?: { kode?: unknown } } | null)?.galat?.kode;
  const alasan = typeof kode === "string" && Object.hasOwn(ALASAN_DITOLAK, kode) ? ALASAN_DITOLAK[kode] : null;
  return alasan ? `Layanan AI menolak data prediksi. Alasan: ${alasan}` : "Layanan AI menolak data prediksi.";
}

export function tidakValid(): never {
  throw new GalatPrediksi("Jawaban layanan AI tidak sesuai kontrak. Prediksi lama tetap tersedia.");
}

export const tanggalAi = Joi.string().pattern(/^[1-9]\d{3}-\d{2}-\d{2}$/).custom((s, h) => {
  const d = new Date(s);
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s ? s : h.error("any.invalid");
});
export const seninAi = tanggalAi.custom((s, h) => new Date(s).getUTCDay() === 1 ? s : h.error("any.invalid"));
export const jumlahAi = Joi.number().integer().min(0).max(2147483647);
export const pasanganAi = { produk_kode: Joi.string().trim(), cabang_kode: Joi.string().trim() };
const versi_model = Joi.string().trim().max(40);
const desimal = Joi.number().min(0).precision(2).max(99999999.99);
const persen = desimal.max(999.99);
const kesehatan = Joi.object({ status: Joi.valid("ok"), versi_model });
const model = Joi.object({
  versi_model,
  dilatih_pada: Joi.string().isoDate().pattern(/T.*(?:Z|[+-]\d\d:\d\d)$/).custom((s, h) =>
    tanggalAi.validate(s.slice(0, 10)).error ? h.error("any.invalid") : s),
  horizon_minggu: Joi.valid(HORIZON),
  interval: Joi.valid(0.8),
  metrik: Joi.object({ wape: persen, mape: persen, wape_baseline: persen }),
  catatan: Joi.string().allow(""),
});
const jawaban = Joi.object({
  versi_model,
  prediksi: Joi.array().items(Joi.object({
    ...pasanganAi, minggu: seninAi, prediksi: desimal,
    batas_bawah: desimal.max(Joi.ref("prediksi")), batas_atas: desimal.min(Joi.ref("prediksi")),
  })),
  rekomendasi: Joi.array().items(Joi.object({
    ...pasanganAi, prediksi_kebutuhan: jumlahAi, saran_jumlah: jumlahAi, saran_tanggal: tanggalAi,
    rata_mingguan: desimal, lead_time_hari: jumlahAi, safety_stock: jumlahAi, penjelasan: Joi.string().allow("").max(300),
    penjelasan_sumber: Joi.valid("gemini", "templat").optional(),
  })),
  peringatan: Joi.array().items(Joi.string()),
});

function periksa<T>(skema: Joi.Schema, data: unknown): T {
  const { error, value } = skema.validate(data, { convert: false, presence: "required", stripUnknown: { objects: true } });
  if (error) tidakValid();
  return value;
}

export function bacaKesehatan(data: unknown) {
  return periksa<{ versi_model: string }>(kesehatan, data).versi_model;
}

export function bacaModel(data: unknown, versi: string) {
  const hasil = periksa<ModelAi>(model, data);
  if (hasil.versi_model !== versi) tidakValid();
  return hasil;
}

export function bacaPrediksi(data: unknown, versi: string, badan: Permintaan): Jawaban & { jumlahKodeDilewati: number } {
  const hasil = periksa<Jawaban>(jawaban, data);
  if (hasil.versi_model !== versi) tidakValid();

  const diminta = new Map(badan.stok.map((p) => [kunci(p), new Set<string>()]));
  const minggu = new Set(Array.from({ length: HORIZON }, (_, i) => tambahHari(badan.minggu_mulai, i * 7)));
  const saran = new Set<string>();
  const peringatan = new Set(hasil.peringatan);
  // Hitung tiap kode sekali meski muncul di banyak minggu atau cabang.
  const produkDiminta = new Set(badan.stok.map((p) => p.produk_kode));
  const cabangDiminta = new Set(badan.stok.map((p) => p.cabang_kode));
  const produkDilewati = new Set<string>();
  const cabangDilewati = new Set<string>();
  function dikenal(p: Pasangan) {
    if (diminta.has(kunci(p))) return true;
    if (!produkDiminta.has(p.produk_kode)) produkDilewati.add(p.produk_kode);
    if (!cabangDiminta.has(p.cabang_kode)) cabangDilewati.add(p.cabang_kode);
    peringatan.add(`Pasangan ${p.produk_kode} di ${p.cabang_kode} tidak dikenal dan dilewati.`);
    return false;
  }
  const prediksi = hasil.prediksi.filter(dikenal);
  const rekomendasi = hasil.rekomendasi.filter(dikenal);
  for (const p of prediksi) {
    const deret = diminta.get(kunci(p))!;
    if (!minggu.has(p.minggu) || deret.has(p.minggu)) tidakValid();
    deret.add(p.minggu);
  }
  for (const r of rekomendasi) {
    if (saran.has(kunci(r))) tidakValid();
    saran.add(kunci(r));
  }
  // Kode yang muncul di hasil pasangan lain sudah dikenal. Peringatan riwayat
  // pendek untuk satu produk tidak boleh menutupi produk hilang di cabang yang sama.
  const produkDikenal = new Set(rekomendasi.map((r) => r.produk_kode));
  const cabangDikenal = new Set(rekomendasi.map((r) => r.cabang_kode));
  function disebut(kode: string) {
    // Tanda baca di dalam kode bersifat harfiah. BAN-10 tidak menyebut BAN-1.
    const literal = kode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pola = new RegExp(String.raw`(?<![\p{L}\p{N}_-])${literal}(?![\p{L}\p{N}_-])`, "u");
    return hasil.peringatan.some((teks) => pola.test(teks));
  }
  for (const p of badan.stok) {
    const n = diminta.get(kunci(p))!.size;
    const ada = saran.has(kunci(p));
    if (n === HORIZON && ada) continue;
    if (n || ada) tidakValid();
    const produk = !produkDikenal.has(p.produk_kode) && disebut(p.produk_kode);
    const cabang = !cabangDikenal.has(p.cabang_kode) && disebut(p.cabang_kode);
    if (!produk && !cabang) tidakValid();
    if (produk) produkDilewati.add(p.produk_kode);
    if (cabang) cabangDilewati.add(p.cabang_kode);
  }
  if (!saran.size) tidakValid();
  const jumlahKodeDilewati = produkDilewati.size + cabangDilewati.size;
  return { versi_model: versi, prediksi, rekomendasi, peringatan: [...peringatan], jumlahKodeDilewati };
}
