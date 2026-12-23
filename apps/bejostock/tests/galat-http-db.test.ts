import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import type { PrismaClient } from "../src/generated/prisma/client";
import { buatToken } from "../src/features/auth/token";
import { GalatApi, responsGalat, tanganiRute } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
describe("Audit galat HTTP di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let token: string | undefined;
  const muat = createRequire(import.meta.url);
  const idSesi = muat.resolve("next/headers");
  const asli = muat.cache[idSesi];
  let where: { aksi: string; id: { gt: number } };
  before(async () => {
    // Hanya konteks sesi Next yang diganti. Penulisan dan pelipatan memakai MySQL.
    const modul = new Module(idSesi);
    modul.exports = { cookies: async () => ({ get: () => ({ value: token }) }) };
    modul.loaded = true;
    muat.cache[idSesi] = modul;
    process.env.SESSION_SECRET = crypto.randomUUID();
    process.env.DATABASE_URL = url;
    db = (await import("../src/lib/db")).db;
  });
  beforeEach(async () => {
    token = undefined;
    const awal = await db.logAktivitas.findFirst({ orderBy: { id: "desc" } });
    where = { aksi: "galat_http", id: { gt: awal?.id ?? 0 } };
  });
  afterEach(async () => { await db.logAktivitas.deleteMany({ where }); });
  after(async () => {
    if (asli) muat.cache[idSesi] = asli;
    else delete muat.cache[idSesi];
    await db?.$disconnect();
  });

  it("mencatat sekali 401 dari log tanpa akun dan tanpa isi permintaan", async () => {
    const rute = tanganiRute(async () => {
      throw new GalatApi(401, "BELUM_MASUK", "Sesi berakhir, silakan masuk lagi.", { nama: "rahasia" });
    });
    const respons = await rute(new Request("http://localhost/api/v1/log?token=rahasia", {
      headers: { cookie: "sesi=rahasia", "x-api-key": "rahasia" },
    }), {});
    assert.equal(respons.status, 401);
    const baris = await db.logAktivitas.findMany({ where });
    assert.equal(baris.length, 1);
    assert.equal(baris[0].penggunaId, null);
    assert.equal(baris[0].entitas, "http");
    const detail = baris[0].detail as Record<string, unknown>;
    assert.match(String(detail.idPermintaan), /^[a-f0-9-]{36}$/);
    assert.deepEqual(detail, {
      status: 401, kode: "BELUM_MASUK", metode: "GET", jalur: "/api/v1/log",
      pesan: "Sesi berakhir, silakan masuk lagi.", hulu: null, durasiMs: null,
      jumlah: 1, idPermintaan: detail.idPermintaan, cabangId: null,
    });
  });

  it("melipat permintaan serentak selama 60 detik untuk IP dan jalur yang sama", async (t) => {
    const rute = tanganiRute(async () => {
      throw new GalatApi(404, "TIDAK_DITEMUKAN", "Nota tidak ditemukan.");
    });
    const kirim = (id: string, ip = "192.0.2.1") =>
      rute(new Request(`http://localhost/api/v1/kasir/transaksi/${id}?kunci=rahasia`,
        { headers: { "x-forwarded-for": ip } }), {});
    await Promise.all(Array.from({ length: 12 }, (_, i) => kirim(String(i + 1))));
    await kirim("rahasia", "192.0.2.2");
    const baris = await db.logAktivitas.findMany({ where, orderBy: { id: "asc" } });
    assert.equal(baris.length, 2);
    const detail = baris.map((r) => r.detail as Record<string, unknown>);
    assert.deepEqual(detail.map((r) => r.jumlah), [12, 1]);
    assert.ok(detail.every((r) => r.jalur === "/api/v1/kasir/transaksi/:id"));
    assert.doesNotMatch(JSON.stringify(detail), /rahasia|192\.0\.2/);
    const sekarang = Date.now();
    t.mock.method(Date, "now", () => sekarang + 60_001);
    await kirim("13");
    assert.equal(await db.logAktivitas.count({ where }), 3);
  });

  it("membedakan akun, memakai cabang sesi dan melipat akun yang sama walau IP berubah", async () => {
    const admin = await db.pengguna.findMany({ where: { peran: "admin" }, take: 2 });
    assert.equal(admin.length, 2);
    const rute = tanganiRute(async () => {
      throw new GalatApi(403, "DITOLAK", "Kamu tidak punya hak untuk aksi ini.");
    });
    for (const [i, akun] of [admin[0], admin[0], admin[1]].entries()) {
      token = await buatToken({ uid: akun.id, cabangId: akun.cabangId, peran: akun.peran });
      await rute(new Request("http://localhost/api/v1/log", {
        headers: { "x-real-ip": `192.0.2.${i + 1}` },
      }), {});
    }
    const baris = await db.logAktivitas.findMany({ where, orderBy: { id: "asc" } });
    assert.deepEqual(baris.map((r) => r.penggunaId), admin.map((a) => a.id));
    const detail = baris.map((r) => r.detail as Record<string, unknown>);
    assert.deepEqual(detail.map((d) => d.cabangId), admin.map((a) => a.cabangId));
    assert.deepEqual(detail.map((d) => d.jumlah), [2, 1]);
  });

  it("menghapus isian dinamis dan menyimpan paling banyak 200 karakter pesan aman", async () => {
    for (const [i, pesan] of [
      "Satuan rahasia ditambahkan dua kali",
      "Stok tidak cukup: tersedia 20, diminta 98765",
      "Gagal menghubungi http://internal/rahasia",
      "A".repeat(250),
    ].entries()) {
      const rute = tanganiRute(async () => { throw new GalatApi(409, "KONFLIK", pesan); });
      const res = await rute(new Request("http://localhost/api/v1/produk/42/satuan", {
        method: "POST", headers: { "x-real-ip": `192.0.2.${i + 1}` }, body: "rahasia",
      }), {});
      assert.equal((await res.json()).error.pesan, pesan);
    }
    const baris = await db.logAktivitas.findMany({ where, orderBy: { id: "asc" } });
    assert.equal(baris.length, 4);
    assert.doesNotMatch(JSON.stringify(baris), /rahasia|98765|internal/);
    assert.equal((baris[3].detail as Record<string, unknown>).pesan, "A".repeat(200));
  });

  it("memisahkan metode, jalur dan status serta menjaga metadata responsGalat", async () => {
    const panggil = async (metode: string, jalur: string, status: number) => {
      const galat = new GalatApi(status, "GALAT", "Layanan sedang sibuk.");
      const rute = tanganiRute(async () => responsGalat(galat));
      await rute(new Request("http://localhost" + jalur, { method: metode }), {});
    };
    await panggil("GET", "/api/v1/opname/8/item/9", 429);
    await panggil("GET", "/api/v1/opname/11/item/42", 429);
    await panggil("POST", "/api/v1/opname/8/item/9", 429);
    await panggil("GET", "/api/v1/opname/8/item/9", 503);
    await panggil("GET", "/api/v1/harga/pengajuan/ringkasan", 429);
    const baris = await db.logAktivitas.findMany({ where, orderBy: { id: "asc" } });
    const detail = baris.map((r) => r.detail as Record<string, unknown>);
    assert.deepEqual(detail.map((d) => [d.metode, d.jalur, d.status, d.jumlah]), [
      ["GET", "/api/v1/opname/:id/item/:id", 429, 2],
      ["POST", "/api/v1/opname/:id/item/:id", 429, 1],
      ["GET", "/api/v1/opname/:id/item/:id", 503, 1],
      ["GET", "/api/v1/harga/pengajuan/ringkasan", 429, 1],
    ]);
    assert.ok(detail.every((d) => d.pesan === "Layanan sedang sibuk."));
  });

  it("mencatat sesi sebagai anonim jika peran token berbeda dari akun", async () => {
    const admin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin" } });
    token = await buatToken({ uid: admin.id, peran: "owner", cabangId: null });
    const rute = tanganiRute(async () => { throw new GalatApi(401, "BELUM_MASUK", "Sesi berakhir"); });
    await rute(new Request("http://localhost/api/v1/produk"), {});
    const catatan = await db.logAktivitas.findFirstOrThrow({ where });
    assert.equal(catatan.penggunaId, null);
    assert.equal((catatan.detail as Record<string, unknown>).cabangId, null);
  });

  it("mempertahankan pesan aman yang disusun klien saat hulu menolak atau melewati batas waktu", async () => {
    const { catatGalatHttp } = await import("../src/features/log/server/catat-galat");
    const pesan = [
      "Layanan AI menolak data prediksi. Alasan: Belum ada penjualan yang tercatat.",
      "Layanan AI tidak menjawab dalam 120 detik.",
    ];
    for (const [i, teks] of pesan.entries()) {
      await catatGalatHttp({
        status: i ? 504 : 502, kode: "GALAT", metode: "POST", jalur: "/api/forecasting/perbarui",
        pesan: teks, hulu: "layanan-ai", durasiMs: 120000, penggunaId: null, cabangId: null, ip: null,
      });
    }
    const baris = await db.logAktivitas.findMany({ where, orderBy: { id: "asc" } });
    assert.deepEqual(baris.map((r) => (r.detail as Record<string, unknown>).pesan), pesan);
  });
});
