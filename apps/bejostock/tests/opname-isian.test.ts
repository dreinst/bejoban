import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cocokSaringanDraf, type Isian } from "../src/features/opname/isian";

const isian = (stokFisik: string, alasanSelisih: Isian["alasanSelisih"] = ""): Isian => ({
  stokFisik,
  alasanSelisih,
  keteranganSelisih: "",
});

describe("saringan baris draf opname", () => {
  it("tanpa saringan semua baris tampil", () => {
    assert.equal(cocokSaringanDraf(isian("12"), 12, null, false), true);
  });

  it("berselisih: hanya baris dengan selisih bukan nol", () => {
    assert.equal(cocokSaringanDraf(isian("10"), 12, "berselisih", false), true);
    assert.equal(cocokSaringanDraf(isian("12"), 12, "berselisih", false), false);
    assert.equal(cocokSaringanDraf(isian(""), 12, "berselisih", false), false);
  });

  it("berselisih: baris yang sedang diketik tetap tampil walau selisihnya sementara 0 atau kosong", () => {
    // Sistem 12, admin mengetik 120: setelah "12" selisihnya 0, baris tidak boleh hilang sebelum "0" diketik.
    assert.equal(cocokSaringanDraf(isian("12"), 12, "berselisih", true), true);
    assert.equal(cocokSaringanDraf(isian(""), 12, "berselisih", true), true);
  });

  it("belum beralasan: baris berselisih tanpa alasan", () => {
    assert.equal(cocokSaringanDraf(isian("3"), 5, "tanpa-alasan", false), true);
    assert.equal(cocokSaringanDraf(isian("3", "hilang"), 5, "tanpa-alasan", false), false);
    assert.equal(cocokSaringanDraf(isian("5"), 5, "tanpa-alasan", false), false);
  });

  it("belum beralasan: baris yang diketik tetap tampil, tetapi hilang begitu alasannya dipilih", () => {
    // Sistem 5, admin mengetik 50: di "5" selisihnya 0.
    assert.equal(cocokSaringanDraf(isian("5"), 5, "tanpa-alasan", true), true);
    assert.equal(cocokSaringanDraf(isian("50", "salah_catat"), 5, "tanpa-alasan", true), false);
  });
});
