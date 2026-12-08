import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bolehBukaHalaman, cariHalaman } from "../src/features/auth/peran";
import { galatIsianBatas, skemaBatasMinimum, skemaFilterPeringatan } from "../src/features/peringatan/skema";
import { opsiJoi } from "../src/lib/api";

const BARIS_TERLALU_BANYAK = 501;

describe("skemaBatasMinimum", () => {
  const cek = (nilai: unknown) => skemaBatasMinimum.validate(nilai, opsiJoi);

  it("menerima batas 0 sampai 9999", () => {
    const { error, value } = cek([
      { produkId: 1, batas: 0 },
      { produkId: 2, batas: 9999 },
    ]);
    assert.equal(error, undefined);
    assert.deepEqual(value, [
      { produkId: 1, batas: 0 },
      { produkId: 2, batas: 9999 },
    ]);
  });

  it("menolak daftar kosong", () => {
    assert.match(cek([])?.error?.message ?? "", /Tidak ada batas yang diubah/);
  });

  it("menolak lebih dari 500 baris", () => {
    const baris = Array.from({ length: BARIS_TERLALU_BANYAK }, (_, i) => ({ produkId: i + 1, batas: 1 }));
    assert.ok(cek(baris).error);
  });

  it("menolak produk ganda", () => {
    const { error } = cek([
      { produkId: 7, batas: 1 },
      { produkId: 7, batas: 2 },
    ]);
    assert.match(error?.message ?? "", /hanya boleh muncul sekali/);
  });

  it("menolak batas negatif, pecahan, dan di atas 9999", () => {
    for (const batas of [-1, 1.5, 10000]) {
      assert.ok(cek([{ produkId: 1, batas }]).error, `batas ${batas} seharusnya ditolak`);
    }
  });

  it("menolak produkId bukan bilangan positif", () => {
    assert.ok(cek([{ produkId: 0, batas: 1 }]).error);
  });
});

describe("skemaFilterPeringatan", () => {
  it("status bawaan aktif", () => {
    const { error, value } = skemaFilterPeringatan.validate({}, opsiJoi);
    assert.equal(error, undefined);
    assert.equal(value.status, "aktif");
  });

  it("menerima angka dari query string", () => {
    const { value } = skemaFilterPeringatan.validate({ status: "ditutup", cabangId: "2", halaman: "3" }, opsiJoi);
    assert.deepEqual(value, { status: "ditutup", cabangId: 2, halaman: 3 });
  });

  it("menolak status lain dan pencarian lebih dari 60 karakter", () => {
    assert.ok(skemaFilterPeringatan.validate({ status: "semua" }, opsiJoi).error);
    assert.ok(skemaFilterPeringatan.validate({ q: "x".repeat(61) }, opsiJoi).error);
  });
});

describe("galatIsianBatas", () => {
  it("isian sah tidak punya galat", () => {
    for (const teks of ["0", "5", "9999"]) assert.equal(galatIsianBatas(teks), null);
  });

  it("isian kosong, pecahan, negatif, dan terlalu besar punya pesan", () => {
    assert.match(galatIsianBatas("") ?? "", /Wajib diisi/);
    assert.match(galatIsianBatas("2.5") ?? "", /bilangan bulat/);
    assert.match(galatIsianBatas("-1") ?? "", /0 sampai 9999/);
    assert.match(galatIsianBatas("10000") ?? "", /0 sampai 9999/);
  });
});

describe("hak akses halaman peringatan", () => {
  it("/peringatan untuk admin dan owner", () => {
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/peringatan"), true);
    assert.equal(bolehBukaHalaman({ peran: "owner" }, "/peringatan"), true);
  });

  it("/peringatan/batas khusus owner", () => {
    assert.equal(cariHalaman("/peringatan/batas")?.jalur, "/peringatan/batas");
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/peringatan/batas"), false);
    assert.equal(bolehBukaHalaman({ peran: "owner" }, "/peringatan/batas"), true);
  });
});
