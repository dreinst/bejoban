import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, beforeEach, it, mock } from "node:test";
import type { MasukanGalatHttp } from "../src/features/log/galat-http";
import type { mintaPrediksi } from "../src/features/forecasting/layanan-ai";

const muat = createRequire(import.meta.url);
const catatan: MasukanGalatHttp[] = [];
const idPencatat = muat.resolve("../src/features/log/server/catat-galat");
const asli = muat.cache[idPencatat];
const pencatat = new Module(idPencatat);
pencatat.loaded = true;
pencatat.exports = {
  ambilSesi: async () => null,
  catatGalatHttp: async (input: MasukanGalatHttp) => { catatan.push(input); },
};
muat.cache[idPencatat] = pencatat;

// Jalankan rute dan klien asli. Hentikan alur pada panggilan pertama ke layanan tiruan.
const awal = Module.prototype.require;
const tiruan = mock.method(Module.prototype, "require", function (this: Module, nama: string) {
  if (nama === "server-only" || nama === "@/lib/db") return {};
  if (nama === "@/features/auth/sesi") return { wajibAksi: async () => ({ uid: 7, cabangId: null }) };
  if (nama === "@/features/auth/log") return { catatAktivitas: async () => {} };
  if (nama === "./perbarui") {
    return {
      perbaruiPrediksi: (_db: unknown, _url: string, panggil: typeof mintaPrediksi) =>
        panggil({ minggu_mulai: "2026-12-14", horizon_minggu: 12, produk: [], riwayat: [], stok: [] }),
    };
  }
  return awal.call(this, nama);
});
const { POST } = muat("../src/app/api/forecasting/perbarui/route") as typeof import("../src/app/api/forecasting/perbarui/route");
const { perbaruiDariOwner } = muat("../src/features/forecasting/aksi") as typeof import("../src/features/forecasting/aksi");
tiruan.mock.restore();

beforeEach(() => {
  catatan.length = 0;
  process.env.AI_URL = "http://internal.invalid";
  process.env.AI_API_KEY = "rahasia";
  process.env.JADWAL_KUNCI = "rahasia-jadwal";
});
after(() => {
  if (asli) muat.cache[idPencatat] = asli;
  else delete muat.cache[idPencatat];
});

for (const [sebab, status] of [
  ["koneksi gagal", 502], ["waktu habis", 504], ["data ditolak", 502],
  ["kunci ditolak", 502], ["jawaban rusak", 502], ["hulu gagal", 502],
] as const) {
  it(`jadwal mencatat ${status} dan durasi saat ${sebab}`, async (t) => {
    t.mock.method(console, "log", () => {});
    const kendali = new AbortController();
    t.mock.method(AbortSignal, "timeout", () => kendali.signal);
    t.mock.method(globalThis, "fetch", async () => {
      if (sebab === "waktu habis") kendali.abort();
      if (sebab === "waktu habis" || sebab === "koneksi gagal") throw new Error("http://internal.invalid/rahasia");
      const kode = { "data ditolak": 422, "kunci ditolak": 401, "jawaban rusak": 200, "hulu gagal": 500 };
      return new Response("isi-rahasia", { status: kode[sebab] });
    });
    const res = await POST(new Request("http://localhost/api/forecasting/perbarui", {
      method: "POST", headers: { "X-Jadwal-Kunci": "rahasia-jadwal" },
    }));
    assert.equal(res.status, status);
    const hasil = await res.json();
    assert.equal(hasil.status, status);
    assert.equal(catatan.length, 1);
    const [log] = catatan;
    assert.equal(log.status, status);
    assert.equal(log.hulu, "layanan-ai");
    assert.ok(log.durasiMs !== null && Number.isInteger(log.durasiMs) && log.durasiMs >= 0);
    assert.equal(log.pesan, hasil.pesan);
    assert.equal(log.penggunaId, null);
    assert.doesNotMatch(JSON.stringify({ hasil, log }), /internal|rahasia/);
  });
}

it("tombol Owner mencatat penolakan hulu atas nama pemilik tanpa menyalin alasan mentah", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    galat: { kode: "riwayat_kosong", pesan: "rahasia" },
  }, { status: 422 }));
  const hasil = await perbaruiDariOwner();
  const pesan = "Layanan AI menolak data prediksi. Alasan: Belum ada penjualan yang tercatat.";
  assert.deepEqual(hasil, { ok: false, status: 502, pesan });
  assert.equal(catatan.length, 1);
  assert.equal(catatan[0].penggunaId, 7);
  assert.equal(catatan[0].status, 502);
  assert.equal(catatan[0].jalur, "/forecasting");
  assert.equal(catatan[0].hulu, "layanan-ai");
  assert.equal(catatan[0].pesan, pesan);
  assert.ok(catatan[0].durasiMs !== null);
  assert.doesNotMatch(JSON.stringify(catatan), /rahasia/);
});
