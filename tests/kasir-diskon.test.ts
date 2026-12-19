import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bagiDiskon, hitungDiskonNota } from "../src/features/kasir/diskon";
import { sidikPermintaan } from "../src/features/kasir/server/permintaan";
import type { InputTransaksi } from "../src/features/kasir/tipe";

describe("diskon per nota", () => {
  it("pengiriman ulang tidak bergantung urutan properti JSON baris", () => {
    const input: InputTransaksi = { metodeBayar: "tunai", idempotencyKey: "tidak-dipakai-dalam-sidik", perkiraanTotal: "100000", baris: [{ produkId: 1, jumlah: 1 }] };
    assert.equal(sidikPermintaan(1, input), sidikPermintaan(1, { ...input, baris: [{ jumlah: 1, produkId: 1 }] }));
  });
  it("menghitung pilihan persentase dan nominal dalam rupiah", () => {
    assert.deepEqual(hitungDiskonNota("320000", { jenis: "persen", nilai: "10" }), { diskon: "32000", total: "288000" });
    assert.deepEqual(hitungDiskonNota("320000", { jenis: "nominal", nilai: "50000" }), { diskon: "50000", total: "270000" });
    assert.deepEqual(hitungDiskonNota("320000", { jenis: "persen", nilai: "12.50" }), { diskon: "40000", total: "280000" });
    assert.deepEqual(hitungDiskonNota("320000"), { diskon: "0", total: "320000" });
  });

  it("menolak diskon yang melebihi subtotal atau persentase tidak sah", () => {
    assert.equal(hitungDiskonNota("100", { jenis: "nominal", nilai: "101" }), null);
    for (const nilai of ["100.01", "-1", "1.234", "1e2", "NaN"]) assert.equal(hitungDiskonNota("100", { jenis: "persen", nilai }), null);
  });

  it("mensyaratkan sisa minimal satu rupiah setelah pembulatan", () => {
    assert.equal(hitungDiskonNota("0"), null);
    assert.equal(hitungDiskonNota("100", { jenis: "persen", nilai: "100" }), null);
    assert.equal(hitungDiskonNota("100", { jenis: "nominal", nilai: "100" }), null);
    assert.equal(hitungDiskonNota("1", { jenis: "persen", nilai: "50" }), null);
    assert.deepEqual(hitungDiskonNota("100", { jenis: "persen", nilai: "99" }), { diskon: "99", total: "1" });
    assert.deepEqual(hitungDiskonNota("100", { jenis: "nominal", nilai: "99" }), { diskon: "99", total: "1" });
  });

  it("membagi diskon ke potongan batch tanpa kehilangan satu rupiah", () => {
    assert.deepEqual(bagiDiskon(["200000", "120000", "100000"], "42000"), ["20000", "12000", "10000"]);
    assert.deepEqual(bagiDiskon(["1", "1", "1"], "2"), ["1", "1", "0"]);
    for (let total = 0; total <= 23; total++) {
      const bagian = bagiDiskon(["3", "7", "13"], String(total));
      assert.equal(bagian.reduce((n, x) => n + BigInt(x), BigInt(0)), BigInt(total));
      assert.ok(bagian.every((x, i) => BigInt(x) <= [BigInt(3), BigInt(7), BigInt(13)][i]));
    }
  });
});
