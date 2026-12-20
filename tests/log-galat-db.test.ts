import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { DetailGalatHttp } from "../src/features/log/galat-http";
import { ambilLog } from "../src/features/log/server/query";

const url = process.env.DATABASE_URL_UJI;
it("menyaring galat di MySQL sebelum menghitung dan membagi halaman", {
  skip: !url && "DATABASE_URL_UJI tidak diisi",
}, async (t) => {
  const db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
  t.after(() => db.$disconnect());
  const batal = new Error("Batalkan data uji");
  await assert.rejects(db.$transaction(async (tx) => {
    const akun = await tx.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    const sesi = { uid: akun.id, username: akun.username, peran: "owner" as const, cabangId: null };
    const filter = { dari: "2008-06-07", sampai: "2008-06-07", halaman: 1 };
    const detail: DetailGalatHttp = {
      status: 502, metode: "POST", jalur: "/api/forecasting/perbarui", kode: "GALAT",
      pesan: "Layanan AI tidak menjawab.", hulu: "layanan-ai", durasiMs: 0,
      jumlah: 3, cabangId: null, idPermintaan: randomUUID(),
    };
    const data = {
      aksi: "galat_http", entitas: "http", penggunaId: akun.id,
      waktu: new Date("2008-06-07T00:00:00Z"), detail,
    };
    await tx.logAktivitas.createMany({ data: [
      { ...data, detail: { ...detail, rahasia: "jangan-tampilkan" } },
      { ...data, aksi: "aktivitas_lain" },
      { ...data, detail: { ...detail, status: 504 } },
      { ...data, penggunaId: null, detail: { ...detail, jalur: "/api/v1/log" } },
      ...Array.from({ length: 21 }, (_, i) => ({
        ...data, detail: { ...detail, status: i ? 400 : 499, jalur: "/api/v1/kasir/transaksi/:id" },
      })),
    ] });
    const hasil = await ambilLog(tx, sesi, { ...filter, status: "502", jalur: "forecasting", penggunaId: akun.id });
    assert.equal(hasil.meta.total, 1);
    assert.deepEqual(hasil.baris[0].galatHttp, detail);
    const rincian = hasil.baris[0].rincian;
    assert.deepEqual(rincian[0], { label: "Pesan", nilai: detail.pesan });
    assert.ok(rincian.some((r) => r.label === "Durasi" && r.nilai === "0 ms"));
    assert.ok(!rincian.some((r) => r.label === "ID cabang"));
    assert.doesNotMatch(JSON.stringify(hasil), /jangan-tampilkan/);
    const kedua = await ambilLog(tx, sesi, { ...filter, halaman: 2, status: "4xx" });
    assert.deepEqual(kedua.meta, { halaman: 2, per: 20, total: 21 });
    assert.equal(kedua.baris[0].galatHttp?.status, 499);
    assert.equal((await ambilLog(tx, sesi, { ...filter, status: "5xx" })).meta.total, 3);
    assert.equal((await ambilLog(tx, sesi, { ...filter, jalur: "perbarui" })).meta.total, 2);
    assert.equal((await ambilLog(tx, sesi, { ...filter, jalur: "perb_rui" })).meta.total, 0);
    assert.equal((await ambilLog(tx, sesi, { ...filter, aksi: "galat_http" })).meta.total, 24);
    const anonim = await ambilLog(tx, sesi, { ...filter, jalur: "/api/v1/log" });
    assert.equal(anonim.meta.total, 1);
    assert.equal(anonim.baris[0].pengguna, null);
    throw batal;
  }), (e) => e === batal);
});
