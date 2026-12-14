import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { skemaTransaksi } from "../src/features/kasir/skema";
import { sidikPermintaan } from "../src/features/kasir/server/permintaan";

const input = { metodeBayar: "tunai" as const, perkiraanTotal: "100000", idempotencyKey: randomUUID(), baris: [{ produkId: 1, jumlah: 1 }] };
const susulan = { nomorManual: "MAN-001", waktuTransaksi: "2026-01-02T10:00:00+07:00", alasan: "Aplikasi tidak dapat diakses" };
describe("nota susulan", () => {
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
