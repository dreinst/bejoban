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

  it("P04-1-05: nilai tepat di tengah dibulatkan konsisten menjauhi nol, juga untuk margin negatif", () => {
    assert.equal(bulatSatuDesimal(14.25), 14.3);
    assert.equal(bulatSatuDesimal(14.35), 14.4);
    assert.equal(bulatSatuDesimal(-14.25), -14.3);
    assert.equal(bulatSatuDesimal(-14.35), -14.4);
    assert.equal(bulatSatuDesimal(-14.24), -14.2);
    assert.ok(Object.is(bulatSatuDesimal(-0.04), 0), "−0,04 menjadi 0, bukan −0");
  });

  it("P04-1-04: harga beli 0 atau harga jual 0 tidak menghasilkan NaN atau Infinity", () => {
    assert.equal(hitungMarginPersen(1_050_000, 0), 100);
    assert.equal(hitungMarginPersen(0, 0), null);
    assert.equal(hitungMarginPersen(0, 900_000), null);
    const { selisihPersen } = hitungSelisih(0, 0);
    assert.ok(Number.isFinite(selisihPersen));
  });

  it("persen yang tepat di tengah dari harga sungguhan tetap menjauhi nol meski pecahan biner tidak tepat", () => {
    // (457 − 400) ÷ 400 = 14,25% dan (400 − 343) ÷ 400 = 14,25%; dibagi lalu dikali 100 menghasilkan 14,2499…
    assert.equal(hitungSelisih(400, 457).selisihPersen, 14.3);
    assert.equal(hitungMarginPersen(400, 343), 14.3);
    // (145 − 400) ÷ 400 = −63,75%, sebelumnya menjadi −63,7.
    assert.equal(hitungSelisih(400, 145).selisihPersen, -63.8);
    assert.equal(hitungMarginPersen(400, 457), -14.3);
    // Semua kombinasi yang hasil tepatnya x,x5: hitung pakai bilangan bulat sebagai pembanding.
    for (let lama = 100; lama <= 2_000; lama += 100) {
      for (let baru = 1; baru <= 2 * lama; baru++) {
        const kaliSeribu = (baru - lama) * 1_000;
        if (kaliSeribu % lama === 0 || (kaliSeribu * 2) % lama !== 0) continue;
        const harapan = (Math.sign(kaliSeribu) * Math.ceil(Math.abs(kaliSeribu) / lama)) / 10;
        assert.equal(hitungSelisih(lama, baru).selisihPersen, harapan, `${lama} → ${baru}`);
      }
    }
  });
});

describe("skemaAjukanHarga", () => {
  const cek = (nilai: unknown) => skemaAjukanHarga.validate(nilai, opsiJoi);

  it("menerima isian sah dan memangkas alasan", () => {
    const { error, value } = cek({ batchId: 3, hargaBaru: 950_000, alasan: "  Cuci gudang  " });
    assert.equal(error, undefined);
    assert.equal(value.alasan, "Cuci gudang");
  });

  it("menolak harga 0, negatif, pecahan, dan di atas batas di field hargaBaru", () => {
    for (const hargaBaru of [0, -5, 1.5, 1500.5, 1_000_000_000_000]) {
      const { error } = cek({ batchId: 1, hargaBaru, alasan: "Alasan sah" });
      assert.deepEqual(error?.details[0]?.path, ["hargaBaru"], `harga ${hargaBaru} seharusnya ditolak di hargaBaru`);
    }
  });

  it("alasan 5–500 karakter", () => {
    assert.match(cek({ batchId: 1, hargaBaru: 1, alasan: "abcd" }).error?.message ?? "", /minimal 5/);
    for (const alasan of ["abcd", "x".repeat(501)]) {
      assert.deepEqual(cek({ batchId: 1, hargaBaru: 1, alasan }).error?.details[0]?.path, ["alasan"]);
    }
    assert.equal(cek({ batchId: 1, hargaBaru: 1, alasan: "x".repeat(500) }).error, undefined);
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
    for (const status of ["belum_ditinjau", "lainnya"]) {
      assert.deepEqual(skemaTandaiTinjauan.validate({ status }, opsiJoi).error?.details[0]?.path, ["status"]);
    }
    assert.ok(skemaTandaiTinjauan.validate({}, opsiJoi).error);
  });

  it("filter pengajuan mengubah angka dari query string dan menolak tipe diskon", () => {
    const { value } = skemaFilterPengajuan.validate({ status: "menunggu", cabangId: "2" }, opsiJoi);
    assert.deepEqual(value, { status: "menunggu", cabangId: 2 });
    for (const tipe of ["diskon", "lainnya"]) {
      assert.deepEqual(skemaFilterPengajuan.validate({ tipe }, opsiJoi).error?.details[0]?.path, ["tipe"]);
    }
    assert.equal(skemaFilterPengajuan.validate({ tipe: "restock" }, opsiJoi).error, undefined);
    assert.equal(skemaFilterPengajuan.validate({ tipe: "ubah_batch" }, opsiJoi).error, undefined);
  });

  it("filter pengajuan memangkas pencarian dan menolak lebih dari 60 karakter", () => {
    const { value } = skemaFilterPengajuan.validate({ q: "  BAN-001 " }, opsiJoi);
    assert.deepEqual(value, { q: "BAN-001" });
    assert.ok(skemaFilterPengajuan.validate({ q: "x".repeat(61) }, opsiJoi).error);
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
