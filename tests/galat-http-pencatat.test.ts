import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, it, mock } from "node:test";
import { catatGalatHttp } from "../src/features/log/server/catat-galat";
import type { MasukanGalatHttp } from "../src/features/log/galat-http";

const muat = createRequire(import.meta.url);
const id = muat.resolve("../src/lib/db");
const awal = muat.cache[id];
const simpan = mock.fn(async () => ({ id: 1 }));
const modul = new Module(id);
modul.exports = { db: { logAktivitas: { create: simpan } } };
modul.loaded = true;
muat.cache[id] = modul;
after(() => {
  if (awal) muat.cache[id] = awal;
  else delete muat.cache[id];
});

const input: MasukanGalatHttp = {
  metode: "GET", jalur: "/api/v1/log", status: 500, kode: "GALAT", pesan: "Terjadi kesalahan.",
  cabangId: null, penggunaId: null, ip: null, hulu: null, durasiMs: null,
};

it("pencatat gagal tanpa melempar, lalu dapat mencoba kembali pada jalur yang sama", async () => {
  simpan.mock.mockImplementationOnce(async () => { throw new Error("Koneksi terputus"); });
  await assert.doesNotReject(catatGalatHttp(input));
  await assert.doesNotReject(catatGalatHttp(input));
  assert.equal(simpan.mock.callCount(), 2);
});

it("pencatat sendiri membatasi waktu tunggu basis data", { timeout: 2000 }, async () => {
  simpan.mock.resetCalls();
  simpan.mock.mockImplementationOnce(() => new Promise<{ id: number }>(() => {}));
  await assert.doesNotReject(catatGalatHttp({ ...input, status: 503 }));
  assert.equal(simpan.mock.callCount(), 1);
});
