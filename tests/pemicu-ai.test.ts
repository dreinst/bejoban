import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, beforeEach, it, mock } from "node:test";
import { bolehKelolaForecasting } from "../src/features/auth/peran";

// Muat route dan aksi asli lewat tsx. Ganti dependensi server Next di proses tes ini
// agar pengujian tidak perlu sesi browser, server AI atau koneksi database.
const muat = createRequire(import.meta.url);
const awal = new Map<string, NodeJS.Module | undefined>();
function ganti(jalur: string, isi: object) {
  const id = muat.resolve(jalur);
  awal.set(id, muat.cache[id]);
  const modul = new Module(id);
  modul.exports = isi;
  modul.loaded = true;
  muat.cache[id] = modul;
}

const kunciAwal = process.env.JADWAL_KUNCI;
const hasil = { ok: true as const, versi: "uji", jumlahKodeDilewati: 2, peringatan: 3 };
type Hasil = Awaited<ReturnType<typeof import("../src/features/forecasting/pembaruan-server").jalankanPembaruan>>;
const jalankan = mock.fn(async (): Promise<Hasil> => hasil);
const simpanLog = mock.fn(async (arg: { data: unknown }) => arg.data);
class GalatAkses extends Error {}
let peran: "owner" | "admin" = "admin";
const wajibAksi = mock.fn(async (boleh: typeof bolehKelolaForecasting) => {
  if (!boleh({ peran })) throw new GalatAkses("Ditolak");
  return { uid: 9 };
});

ganti("../src/lib/db", { db: {
  logAktivitas: { create: simpanLog },
} });
ganti("../src/features/auth/sesi", { wajibAksi, GalatAkses });
ganti("../src/features/forecasting/pembaruan-server", { jalankanPembaruan: jalankan });
ganti("next/cache", { refresh() {} });

const { POST } = muat("../src/app/api/forecasting/perbarui/route") as typeof import("../src/app/api/forecasting/perbarui/route");
const { perbaruiDariOwner } = muat("../src/features/forecasting/aksi") as typeof import("../src/features/forecasting/aksi");

beforeEach(() => {
  process.env.JADWAL_KUNCI = "kunci-uji";
  peran = "admin";
  for (const fungsi of [jalankan, simpanLog, wajibAksi]) fungsi.mock.resetCalls();
});

after(() => {
  if (kunciAwal === undefined) delete process.env.JADWAL_KUNCI;
  else process.env.JADWAL_KUNCI = kunciAwal;
  for (const [id, modul] of awal) {
    if (modul) muat.cache[id] = modul;
    else delete muat.cache[id];
  }
});

function jadwal(kunci?: string) {
  return POST(new Request("http://localhost/api/forecasting/perbarui", {
    method: "POST", headers: kunci ? { "X-Jadwal-Kunci": kunci } : {},
  }));
}

for (const [nama, header, env] of [
  ["tanpa header", undefined, "kunci-uji"],
  ["kunci salah", "salah", "kunci-uji"],
  ["JADWAL_KUNCI kosong", "kunci-uji", ""],
] as const) {
  it(`jadwal menolak ${nama} dengan 401 sebelum memanggil layanan`, async () => {
    process.env.JADWAL_KUNCI = env;
    assert.equal((await jadwal(header)).status, 401);
    assert.equal(jalankan.mock.callCount(), 0);
    assert.equal(simpanLog.mock.callCount(), 0);
  });
}

for (const jawaban of [hasil, { ok: false, status: 409, pesan: "Sedang diperbarui" }] as const) {
  const status = jawaban.ok ? 200 : jawaban.status;
  it(`jadwal dengan kunci benar mengembalikan ${status} dan menulis satu baris JSON ke stdout`, async (t) => {
    const log = t.mock.method(console, "log", () => {});
    jalankan.mock.mockImplementationOnce(async () => jawaban);
    const res = await jadwal("kunci-uji");
    const ringkasan = {
      status, versi: jawaban.ok ? "uji" : null, jumlahKodeDilewati: jawaban.ok ? 2 : null,
    };
    assert.equal(res.status, status);
    assert.deepEqual(await res.json(), { ...jawaban, ...ringkasan });
    assert.equal(jalankan.mock.callCount(), 1);
    assert.equal(simpanLog.mock.callCount(), 0);
    assert.equal(log.mock.callCount(), 1);
    const { durasiMs, ...isi } = JSON.parse(log.mock.calls[0].arguments[0]);
    assert.ok(Number.isInteger(durasiMs) && durasiMs >= 0);
    assert.deepEqual(isi, { pemicu: "jadwal", ...ringkasan });
  });
}

it("aksi Perbarui prediksi memanggil wajibAksi dan berhenti saat admin ditolak", async () => {
  assert.deepEqual(await perbaruiDariOwner(), { ok: false, pesan: "Ditolak" });
  assert.equal(wajibAksi.mock.callCount(), 1);
  assert.equal(wajibAksi.mock.calls[0].arguments[0], bolehKelolaForecasting);
  assert.equal(jalankan.mock.callCount(), 0);
});

it("pembaruan manual mencatat ID owner dari sesi dan jumlah kode yang dilewati", async () => {
  peran = "owner";
  assert.deepEqual(await perbaruiDariOwner(), hasil);
  assert.equal(jalankan.mock.callCount(), 1);
  assert.equal(simpanLog.mock.callCount(), 1);
  assert.deepEqual(simpanLog.mock.calls[0].arguments[0].data, {
    penggunaId: 9, aksi: "perbarui_prediksi", entitas: "model_forecast",
    detail: { pemicu: "owner", status: 200, versi: "uji", jumlahKodeDilewati: 2 },
  });
});
