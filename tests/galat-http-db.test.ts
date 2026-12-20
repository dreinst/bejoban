import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { PrismaClient } from "../src/generated/prisma/client";
import { GalatApi, tanganiRute } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
describe("Audit galat HTTP di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(async () => {
    process.env.DATABASE_URL = url;
    db = (await import("../src/lib/db")).db;
  });
  after(async () => { await db?.$disconnect(); });

  it("mencatat sekali 401 dari log tanpa akun dan tanpa isi permintaan", async (t) => {
    const awal = await db.logAktivitas.findFirst({ orderBy: { id: "desc" } });
    const where = { aksi: "galat_http", id: { gt: awal?.id ?? 0 } };
    t.after(async () => { await db.logAktivitas.deleteMany({ where }); });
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
    const awal = await db.logAktivitas.findFirst({ orderBy: { id: "desc" } });
    const where = { aksi: "galat_http", id: { gt: awal?.id ?? 0 } };
    t.after(async () => { await db.logAktivitas.deleteMany({ where }); });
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
});
