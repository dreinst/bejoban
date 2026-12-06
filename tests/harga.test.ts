import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bolehBukaHalaman, cariHalaman } from "../src/features/auth/peran";
import { bulatSatuDesimal, hitungMarginPersen, hitungSelisih } from "../src/features/harga/hitung";
import {
  skemaAjukanHarga,
  skemaFilterPengajuan,
  skemaFilterTinjauan,
  skemaKeputusan,
  skemaTandaiTinjauan,
} from "../src/features/harga/skema";
import { opsiJoi } from "../src/lib/api";

describe("hitung harga", () => {
  it("margin 900.000 / 1.050.000 → 14,3 (contoh PRD)", () => {
    assert.equal(hitungMarginPersen(1_050_000, 900_000), 14.3);
  });

  it("margin 900.000 / 1.000.000 → 10", () => {
    assert.equal(hitungMarginPersen(1_000_000, 900_000), 10);
  });

  it("margin negatif bila harga jual di bawah harga beli (cuci gudang)", () => {
    assert.equal(hitungMarginPersen(800_000, 900_000), -12.5);
  });

  it("harga jual 0 tidak punya margin", () => {
    assert.equal(hitungMarginPersen(0, 900_000), null);
  });

  it("selisih naik dan turun beserta persennya", () => {
    assert.deepEqual(hitungSelisih(1_000_000, 1_050_000), { selisih: 50_000, selisihPersen: 5 });
    assert.deepEqual(hitungSelisih(300_000, 250_000), { selisih: -50_000, selisihPersen: -16.7 });
  });

  it("harga lama 0 → persen 0, tidak membagi dengan nol", () => {
    assert.deepEqual(hitungSelisih(0, 10_000), { selisih: 10_000, selisihPersen: 0 });
  });

  it("pembulatan satu desimal", () => {
    assert.equal(bulatSatuDesimal(14.2857), 14.3);
    assert.equal(bulatSatuDesimal(14.24), 14.2);
  });
});

describe("skemaAjukanHarga", () => {
  const cek = (nilai: unknown) => skemaAjukanHarga.validate(nilai, opsiJoi);

  it("menerima isian sah dan memangkas alasan", () => {
    const { error, value } = cek({ batchId: 3, hargaBaru: 950_000, alasan: "  Cuci gudang  " });
    assert.equal(error, undefined);
    assert.equal(value.alasan, "Cuci gudang");
  });

  it("menolak harga 0, pecahan, dan di atas batas", () => {
    for (const hargaBaru of [0, 1.5, 1_000_000_000_000]) {
      assert.ok(cek({ batchId: 1, hargaBaru, alasan: "Alasan sah" }).error, `harga ${hargaBaru} seharusnya ditolak`);
    }
  });

  it("alasan 5–500 karakter", () => {
    assert.match(cek({ batchId: 1, hargaBaru: 1, alasan: "abcd" }).error?.message ?? "", /minimal 5/);
    assert.ok(cek({ batchId: 1, hargaBaru: 1, alasan: "x".repeat(501) }).error);
    assert.ok(cek({ batchId: 1, hargaBaru: 1 }).error);
  });

  it("batch wajib dipilih", () => {
    assert.match(cek({ hargaBaru: 1, alasan: "Alasan sah" }).error?.message ?? "", /Batch/);
  });
});

describe("skema keputusan dan tinjauan", () => {
  it("catatan keputusan opsional, maksimal 500", () => {
    assert.equal(skemaKeputusan.validate({}, opsiJoi).error, undefined);
    assert.ok(skemaKeputusan.validate({ catatan: "x".repeat(501) }, opsiJoi).error);
  });

  it("tandai hanya ditinjau atau ditandai", () => {
    assert.equal(skemaTandaiTinjauan.validate({ status: "ditandai" }, opsiJoi).error, undefined);
    assert.ok(skemaTandaiTinjauan.validate({ status: "belum_ditinjau" }, opsiJoi).error);
    assert.ok(skemaTandaiTinjauan.validate({}, opsiJoi).error);
  });

  it("filter pengajuan mengubah angka dari query string dan menolak tipe diskon", () => {
    const { value } = skemaFilterPengajuan.validate({ status: "menunggu", cabangId: "2" }, opsiJoi);
    assert.deepEqual(value, { status: "menunggu", cabangId: 2 });
    assert.ok(skemaFilterPengajuan.validate({ tipe: "diskon" }, opsiJoi).error);
  });

  it("filter tinjauan menolak tanggal akhir sebelum tanggal awal", () => {
    const { error } = skemaFilterTinjauan.validate({ dari: "2026-12-06", sampai: "2026-12-01" }, opsiJoi);
    assert.match(error?.message ?? "", /tidak boleh sebelum/);
    assert.equal(skemaFilterTinjauan.validate({ dari: "2026-12-01", sampai: "2026-12-06" }, opsiJoi).error, undefined);
  });
});

describe("hak akses halaman harga", () => {
  it("/harga untuk admin dan owner", () => {
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/harga"), true);
    assert.equal(bolehBukaHalaman({ peran: "owner" }, "/harga"), true);
  });

  it("/harga/ajukan dan /harga/[id] untuk keduanya, /harga/tinjauan khusus owner", () => {
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/harga/ajukan"), true);
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/harga/12"), true);
    assert.equal(cariHalaman("/harga/tinjauan")?.jalur, "/harga/tinjauan");
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/harga/tinjauan"), false);
    assert.equal(bolehBukaHalaman({ peran: "owner" }, "/harga/tinjauan"), true);
  });
});
