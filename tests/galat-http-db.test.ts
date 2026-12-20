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
});
