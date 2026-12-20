import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, beforeEach, it, mock } from "node:test";
import type { MasukanGalatHttp } from "../src/features/log/galat-http";
import { pantauRute, tanganiRute } from "../src/lib/api";

const muat = createRequire(import.meta.url);
const asli = new Map<string, NodeJS.Module | undefined>();
function ganti(jalur: string, isi: object) {
  const id = muat.resolve(jalur);
  asli.set(id, muat.cache[id]);
  const modul = new Module(id);
  modul.exports = isi;
  modul.loaded = true;
  muat.cache[id] = modul;
}

let sesi: { uid: number; peran: "owner"; cabangId: null } | null;
const catatan: MasukanGalatHttp[] = [];
ganti("../src/features/auth/sesi", { ambilSesi: async () => sesi });
const pencatat = {
  ambilSesi: async () => sesi,
  catatGalatHttp: mock.fn(async (input: MasukanGalatHttp) => { catatan.push(input); }),
};
ganti("../src/features/log/server/catat-galat", pencatat);
ganti("../src/lib/db", { db: {} });
ganti("../src/features/stok/query", { ambilRincianProduk: async () => null });
ganti("../src/features/stok/siaran", { dengarStok: () => () => {} });
ganti("../src/features/forecasting/query", { ambilForecasting: async () => ({ siap: false }) });
ganti("../src/features/forecasting/pembaruan-server", {});

const { GET: siaran } = muat("../src/app/api/stok/siaran/route") as typeof import("../src/app/api/stok/siaran/route");
const { GET: produk } = muat("../src/app/api/stok/produk/[produkId]/route") as typeof import("../src/app/api/stok/produk/[produkId]/route");
const { GET: csv } = muat("../src/app/api/forecasting/csv/route") as typeof import("../src/app/api/forecasting/csv/route");
const { POST: jadwal } = muat("../src/app/api/forecasting/perbarui/route") as typeof import("../src/app/api/forecasting/perbarui/route");

beforeEach(() => {
  sesi = null;
  catatan.length = 0;
});
after(() => {
  for (const [id, modul] of asli) {
    if (modul) muat.cache[id] = modul;
    else delete muat.cache[id];
  }
});

const owner = { uid: 1, peran: "owner", cabangId: null } as const;
const stok = () => new Request("http://localhost/api/stok/siaran");
const tanpaCache = { "cache-control": "no-store", "content-type": "application/json" };

it("siaran stok tetap menolak sesi kosong dengan JSON tanpa cache", async () => {
  const res = await siaran(stok());
  assert.equal(res.status, 401);
  assert.deepEqual(Object.fromEntries(res.headers), tanpaCache);
  assert.deepEqual(await res.json(), { galat: "Sesi berakhir" });
  assert.deepEqual(catatan.map((r) => r.status), [401]);
});

it("siaran stok yang sah langsung mengalir tanpa dibaca atau disalin pencatat", async (t) => {
  sesi = owner;
  const salin = t.mock.method(Response.prototype, "clone");
  const res = await siaran(stok());
  t.after(async () => { await res.body?.cancel(); });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "no-store, no-transform");
  assert.equal(res.headers.get("x-accel-buffering"), "no");
  assert.equal(res.headers.get("connection"), "keep-alive");
  assert.equal(res.bodyUsed, false);
  assert.equal(salin.mock.callCount(), 0);
  const pembaca = res.body!.getReader();
  try {
    assert.match(new TextDecoder().decode((await pembaca.read()).value), /^retry: 3000\nevent: detak\ndata: \d+\n\n$/);
  } finally {
    pembaca.releaseLock();
  }
  assert.equal(catatan.length, 0);
});

it("rincian stok mempertahankan 404 dan header", async () => {
  sesi = owner;
  const res = await produk(new Request("http://localhost/api/stok/produk/41"), { params: Promise.resolve({ produkId: "41" }) });
  assert.equal(res.status, 404);
  assert.deepEqual(Object.fromEntries(res.headers), tanpaCache);
  assert.deepEqual(await res.json(), { galat: "Produk tidak ditemukan" });
  assert.deepEqual(catatan.map((r) => r.status), [404]);
});

it("ekspor prediksi tetap mengirim galat berupa teks", async () => {
  const res = await csv(new Request("http://localhost/api/forecasting/csv"));
  assert.equal(res.status, 401);
  assert.deepEqual(Object.fromEntries(res.headers), { "content-type": "text/plain;charset=UTF-8" });
  assert.equal(await res.text(), "Sesi berakhir");
  assert.deepEqual(catatan.map((r) => r.status), [401]);
});

it("jadwal mempertahankan 401 tanpa mencatat kunci, kueri atau isi", async () => {
  const res = await jadwal(new Request("http://localhost/api/forecasting/perbarui?tes=rahasia", {
    method: "POST", headers: { "X-Jadwal-Kunci": "rahasia" }, body: "rahasia",
  }));
  assert.equal(res.status, 401);
  assert.deepEqual(Object.fromEntries(res.headers), { "content-type": "application/json" });
  assert.deepEqual(await res.json(), { pesan: "Kunci jadwal tidak sah." });
  assert.deepEqual(catatan.map((r) => r.status), [401]);
  assert.doesNotMatch(JSON.stringify(catatan), /rahasia/);
});

it("tanganiRute mencatat respons langsung tanpa membaca isinya", async () => {
  for (const status of [400, 429, 500, 502, 503, 504]) {
    const asli = new Response("rahasia", { status });
    const rute = tanganiRute(async () => asli);
    assert.equal(await rute(stok(), {}), asli);
    assert.equal(asli.bodyUsed, false);
    assert.equal(catatan.at(-1)?.status, status);
  }
  assert.equal(catatan.length, 6);
  assert.doesNotMatch(JSON.stringify(catatan), /rahasia/);
});

it("pembungkus meneruskan lemparan semula dan hanya mencatat satu 500 yang aman", async () => {
  const galat = new Error("rahasia");
  const rute = pantauRute(async () => { throw galat; });
  await assert.rejects(rute(stok()), (e) => e === galat);
  assert.deepEqual(catatan.map((r) => r.status), [500]);
  assert.doesNotMatch(JSON.stringify(catatan), /rahasia/);
});

it("respons asli tetap terkirim saat pencatat melempar atau menggantung", { timeout: 2000 }, async () => {
  const gagal = pencatat.catatGalatHttp.mock;
  gagal.resetCalls();
  gagal.mockImplementationOnce(async () => { throw new Error("gagal"); });
  const res = new Response("tetap", { status: 503 });
  const rute = tanganiRute(async () => res);
  assert.equal(await rute(stok(), {}), res);
  gagal.mockImplementationOnce(() => new Promise<void>(() => {}));
  assert.equal(await rute(stok(), {}), res);
  assert.equal(gagal.callCount(), 2);
});
