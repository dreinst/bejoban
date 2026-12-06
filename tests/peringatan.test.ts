import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { putuskanPeringatan } from "../src/features/peringatan/server/evaluasi";

describe("putuskanPeringatan", () => {
  it("stok di bawah batas tanpa peringatan aktif → buka", () => {
    assert.equal(putuskanPeringatan({ jumlah: 2, batas: 5, adaAktif: false }), "buka");
  });

  it("stok tepat sama dengan batas tanpa peringatan aktif → buka", () => {
    assert.equal(putuskanPeringatan({ jumlah: 5, batas: 5, adaAktif: false }), "buka");
  });

  it("stok 0 dengan batas > 0 tanpa peringatan aktif → buka", () => {
    assert.equal(putuskanPeringatan({ jumlah: 0, batas: 1, adaAktif: false }), "buka");
  });

  it("stok masih di bawah batas dan sudah ada peringatan aktif → tetap (tidak membuat kedua)", () => {
    assert.equal(putuskanPeringatan({ jumlah: 3, batas: 5, adaAktif: true }), "tetap");
  });

  it("stok kembali di atas batas dengan peringatan aktif → tutup", () => {
    assert.equal(putuskanPeringatan({ jumlah: 6, batas: 5, adaAktif: true }), "tutup");
  });

  it("stok di atas batas tanpa peringatan aktif → tetap", () => {
    assert.equal(putuskanPeringatan({ jumlah: 10, batas: 5, adaAktif: false }), "tetap");
  });

  it("batas 0 dengan peringatan aktif → tutup", () => {
    assert.equal(putuskanPeringatan({ jumlah: 0, batas: 0, adaAktif: true }), "tutup");
  });

  it("batas 0 tanpa peringatan aktif, walau stok 0 → tetap", () => {
    assert.equal(putuskanPeringatan({ jumlah: 0, batas: 0, adaAktif: false }), "tetap");
  });
});
