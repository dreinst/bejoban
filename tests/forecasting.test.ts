import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  gabungDeret,
  isoWib,
  perkiraanHabis,
  persenLebihBaik,
  prediksiSelamaLeadTime,
  prioritas,
  rentangMusim,
  saranPesan,
  seninDari,
} from "../src/features/forecasting/hitung";

describe("hitungan forecasting", () => {
  it("tanggal WIB dan Senin", () => {
    assert.equal(isoWib(new Date("2026-12-02T18:30:00Z")), "2026-12-03"); // 01.30 WIB
    assert.equal(seninDari("2026-12-03"), "2026-11-30"); // Kamis
    assert.equal(seninDari("2026-11-30"), "2026-11-30"); // Senin
    assert.equal(seninDari("2026-12-06"), "2026-11-30"); // Minggu
  });

  it("prioritas mengikuti batas pesan", () => {
    assert.equal(prioritas(6, "2026-12-03", "2026-12-03"), "tinggi");
    assert.equal(prioritas(6, "2026-12-01", "2026-12-03"), "tinggi");
    assert.equal(prioritas(6, "2026-12-08", "2026-12-03"), "sedang");
    assert.equal(prioritas(6, "2026-12-20", "2026-12-03"), "rendah");
    assert.equal(prioritas(0, "2026-12-03", "2026-12-03"), "rendah");
  });

  it("contoh Figma: saran pesan 5 + 5 - 3 = 7", () => {
    assert.equal(saranPesan(5, 5, 3), 7);
    assert.equal(saranPesan(2, 2, 10), 0);
    assert.equal(prediksiSelamaLeadTime(7, 5), 5);
  });

  it("perkiraan habis", () => {
    assert.equal(perkiraanHabis(0, 5, "2026-12-03"), "2026-12-03");
    assert.equal(perkiraanHabis(3, 7, "2026-12-03"), "2026-12-06");
    assert.equal(perkiraanHabis(3, 0, "2026-12-03"), null);
    assert.equal(perkiraanHabis(3, null, "2026-12-03"), null);
  });

  it("WAPE lebih baik dari baseline", () => {
    assert.equal(persenLebihBaik(18.4, 20.9), 12);
    assert.equal(persenLebihBaik(null, 20), null);
  });

  it("gabung deret semua cabang", () => {
    const hasil = gabungDeret([
      { minggu: "2026-11-30", aktual: null, prediksi: 3, bawah: 2, atas: 4 },
      { minggu: "2026-11-23", aktual: 4, prediksi: null, bawah: null, atas: null },
      { minggu: "2026-11-30", aktual: null, prediksi: 2, bawah: 1, atas: 3 },
      { minggu: "2026-11-23", aktual: 1, prediksi: null, bawah: null, atas: null },
    ]);
    assert.deepEqual(hasil, [
      { minggu: "2026-11-23", aktual: 5, prediksi: null, bawah: null, atas: null },
      { minggu: "2026-11-30", aktual: null, prediksi: 5, bawah: 3, atas: 7 },
    ]);
  });

  it("minggu libur berurutan digabung jadi satu arsiran", () => {
    assert.deepEqual(
      rentangMusim([
        { minggu: "2026-12-21", keterangan: "Hari Natal" },
        { minggu: "2026-12-07", keterangan: "Menjelang libur Natal" },
        { minggu: "2026-12-14", keterangan: "Menjelang libur Natal" },
        { minggu: "2027-02-01", keterangan: null },
      ]),
      [
        { mulai: "2026-12-07", akhir: "2026-12-21", keterangan: "Menjelang libur Natal, Hari Natal" },
        { mulai: "2027-02-01", akhir: "2027-02-01", keterangan: "Musim libur" },
      ],
    );
  });
});
