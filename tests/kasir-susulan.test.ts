import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { skemaCariKasir, skemaTransaksi } from "../src/features/kasir/skema";
import { sidikPermintaan } from "../src/features/kasir/server/permintaan";
import { batasInputWaktuSusulan } from "../src/features/kasir/waktu-susulan";

const input = { metodeBayar: "tunai" as const, perkiraanTotal: "100000", idempotencyKey: randomUUID(), baris: [{ produkId: 1, jumlah: 1 }] };
const susulan = { nomorManual: "MAN-001", waktuTransaksi: new Date(Date.now() - 86400000).toISOString(), alasan: "Aplikasi tidak dapat diakses" };
describe("nota susulan", () => {
  it("memberi batas input menit WIB yang tetap diterima server pada pergantian hari UTC", (t) => {
    const sekarang = new Date("2026-12-16T17:00:30.123Z");
    t.mock.timers.enable({ apis: ["Date"], now: sekarang });
    const batas = batasInputWaktuSusulan(+sekarang);
    assert.deepEqual(batas, { min: "2026-11-17T00:01", max: "2026-12-17T00:00" });
    for (const waktu of [batas.min, batas.max]) {
      assert.equal(skemaCariKasir.validate({ pada: `${waktu}:00+07:00` }).error, undefined);
    }
  });

  it("menolak nota 2001 dan nota lebih dari 30 hari lewat penyimpanan maupun pencarian produk", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-17T03:00:00.000Z") });
    for (const waktuTransaksi of ["2001-01-01T10:00:00+07:00", "2026-11-17T09:59:59.999+07:00"]) {
      assert.ok(skemaTransaksi.validate({ ...input, susulan: { ...susulan, waktuTransaksi } }).error, waktuTransaksi);
      assert.ok(skemaCariKasir.validate({ pada: waktuTransaksi }).error, waktuTransaksi);
    }
  });

  it("menerima tepat 30 hari dan waktu sekarang serta menolak masa depan berdasarkan waktu absolut", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-17T03:00:00.000Z") });
    for (const waktuTransaksi of ["2026-11-17T10:00:00+07:00", "2026-11-17T03:00:00Z", "2026-12-17T10:00:00+07:00"]) {
      assert.equal(skemaTransaksi.validate({ ...input, susulan: { ...susulan, waktuTransaksi } }).error, undefined, waktuTransaksi);
      assert.equal(skemaCariKasir.validate({ pada: waktuTransaksi }).error, undefined, waktuTransaksi);
    }
    assert.ok(skemaTransaksi.validate({ ...input, susulan: { ...susulan, waktuTransaksi: "2026-12-17T10:00:00.001+07:00" } }).error);
  });

  it("menerima referensi, tanggal asli dan alasan yang lengkap", () => {
    const r = skemaTransaksi.validate({ ...input, susulan: { ...susulan, nomorManual: " man-001 " } });
    assert.equal(r.error, undefined);
    assert.equal(r.value.susulan?.nomorManual, "MAN-001");
    for (const nomorManual of ["#001", "MAN:001", "A".repeat(40)]) assert.equal(skemaTransaksi.validate({ ...input, susulan: { ...susulan, nomorManual } }).error, undefined);
    for (const s of [
      { ...susulan, nomorManual: "" }, { ...susulan, alasan: "x" }, { ...susulan, waktuTransaksi: "2999-01-01T00:00:00Z" },
      { ...susulan, waktuTransaksi: "2026-02-30T00:00:00Z" }, { ...susulan, waktuTransaksi: "2026-01-02T10:00" },
    ]) assert.ok(skemaTransaksi.validate({ ...input, susulan: s }).error);
  });

  it("membedakan mode, nomor, waktu dan alasan saat permintaan dikirim ulang", () => {
    const awal = sidikPermintaan(1, { ...input, susulan });
    assert.notEqual(awal, sidikPermintaan(1, input));
    for (const s of [
      { ...susulan, nomorManual: "MAN-002" }, { ...susulan, waktuTransaksi: "2026-01-03T10:00:00+07:00" }, { ...susulan, alasan: "Alasan berbeda" },
    ]) assert.notEqual(awal, sidikPermintaan(1, { ...input, susulan: s }));
  });
});
