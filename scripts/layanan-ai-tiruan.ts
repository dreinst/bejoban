// Hanya untuk uji lokal FS. Layanan asli dibuat AE dan dijalankan terpisah.
import "dotenv/config";
import { createServer } from "node:http";
import Joi from "joi";
import { jumlahAi, pasanganAi, seninAi } from "../src/features/forecasting/jawaban-ai";
import { HORIZON, JUMLAH_MINGGU, kunci, type Permintaan } from "../src/features/forecasting/permintaan-ai";
import { tambahHari } from "../src/features/forecasting/hitung";
import { modelTiruan, prediksiTiruan } from "./prediksi-tiruan";

const kunciApi = process.env.AI_API_KEY;
if (!kunciApi) throw new Error("Isi AI_API_KEY untuk menjalankan tiruan.");
const mode = process.env.AI_TIRUAN_GALAT;

const skema = Joi.object({
  minggu_mulai: seninAi, horizon_minggu: Joi.valid(HORIZON),
  produk: Joi.array().items(Joi.object({
    kode: Joi.string(), kategori: Joi.string(), merek: Joi.string().allow("", null), ukuran: Joi.string().allow("", null),
  })).unique("kode"),
  stok: Joi.array().items(Joi.object({
    ...pasanganAi, jumlah: jumlahAi, batas_minimum: jumlahAi, lead_time_hari: jumlahAi.allow(null),
  })).min(1),
  riwayat: Joi.array().items(Joi.object({ ...pasanganAi, minggu: seninAi, terjual: jumlahAi })),
});

function deretSah(badan: Permintaan) {
  const pasangan = new Map(badan.stok.map((p) => [kunci(p), new Set<string>()]));
  if (pasangan.size !== badan.stok.length) return false;
  const awal = tambahHari(badan.minggu_mulai, -7 * JUMLAH_MINGGU);
  for (const r of badan.riwayat) {
    const minggu = pasangan.get(kunci(r));
    if (!minggu || minggu.has(r.minggu) || r.minggu < awal || r.minggu >= badan.minggu_mulai) return false;
    minggu.add(r.minggu);
  }
  return true;
}

const port = Number(process.env.AI_TIRUAN_PORT ?? 8021);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("AI_TIRUAN_PORT harus berupa bilangan bulat dari 1 sampai 65535.");
}
const alamat = process.env.AI_TIRUAN_HOST ?? "127.0.0.1";
createServer(async (req, res) => {
  function kirim(status: number, data: unknown) {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
  }
  const galat = (status: number, kode: string, pesan: string) => kirim(status, { galat: { kode, pesan } });
  if (req.headers["x-api-key"] !== kunciApi || mode === "401") return galat(401, "kunci", "Kunci salah.");
  if (req.method === "GET" && req.url === "/v1/kesehatan") {
    return kirim(200, { status: "ok", versi_model: modelTiruan.versi_model });
  }
  if (req.method === "GET" && req.url === "/v1/model") return kirim(200, modelTiruan);
  if (req.method !== "POST" || req.url !== "/v1/prediksi") return galat(404, "jalur", "Jalur tidak dikenal.");
  if (mode === "500") return galat(500, "layanan", "Galat tiruan.");
  let badan: Permintaan;
  try {
    let teks = "";
    req.setEncoding("utf8");
    for await (const bagian of req) teks += bagian;
    badan = JSON.parse(teks);
    if (skema.validate(badan, { presence: "required", convert: false }).error) throw new Error();
  } catch {
    return galat(400, "format", "Format permintaan salah.");
  }
  if (!deretSah(badan) || mode === "422") return galat(422, "data", "Data tidak bisa diproses.");
  const hasil = prediksiTiruan(badan);
  if (mode === "rusak") hasil.prediksi.pop();
  if (process.env.AI_TIRUAN_TAMBAHAN === "1") {
    console.log("Mengirim jawaban prediksi dengan kolom tambahan.");
    return kirim(200, { ...hasil, durasi_ms: 10, prediksi: hasil.prediksi.map((p) => ({ ...p, skor: 0.321 })) });
  }
  kirim(200, hasil);
}).listen(port, alamat, () => console.log(`Layanan tiruan FS aktif di http://${alamat}:${port}`));
