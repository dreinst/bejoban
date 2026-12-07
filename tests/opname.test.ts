import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alokasiPengurangan, hitungSelisih, periksaBarisKirim } from "../src/features/opname/server/koreksi";
import { GalatStok } from "../src/features/stok/fifo";

const tgl = (s: string) => new Date(`${s}T03:00:00Z`);

describe("hitungSelisih", () => {
  it("fisik kurang dari sistem → minus", () => {
    assert.equal(hitungSelisih(8, 10), -2);
  });

  it("fisik lebih dari sistem → plus", () => {
    assert.equal(hitungSelisih(13, 10), 3);
  });

  it("sama → 0", () => {
    assert.equal(hitungSelisih(5, 5), 0);
  });
});

describe("alokasiPengurangan", () => {
  const batch = [
    { id: 3, sisa: 5, tanggalMasuk: tgl("2026-11-20") },
    { id: 1, sisa: 2, tanggalMasuk: tgl("2026-10-01") },
    { id: 2, sisa: 4, tanggalMasuk: tgl("2026-11-01") },
  ];

  it("cukup dari batch tertua saja", () => {
    assert.deepEqual(alokasiPengurangan(batch, 2), [{ batchId: 1, kurang: 2 }]);
  });

  it("melintasi beberapa batch, urut tanggal masuk", () => {
    assert.deepEqual(alokasiPengurangan(batch, 8), [
      { batchId: 1, kurang: 2 },
      { batchId: 2, kurang: 4 },
      { batchId: 3, kurang: 2 },
    ]);
  });

  it("tanggal sama → id terkecil dulu, batch sisa 0 dilewati", () => {
    const sama = [
      { id: 9, sisa: 3, tanggalMasuk: tgl("2026-11-01") },
      { id: 7, sisa: 0, tanggalMasuk: tgl("2026-11-01") },
      { id: 8, sisa: 3, tanggalMasuk: tgl("2026-11-01") },
    ];
    assert.deepEqual(alokasiPengurangan(sama, 4), [
      { batchId: 8, kurang: 3 },
      { batchId: 9, kurang: 1 },
    ]);
  });

  it("jumlah 0 → tidak ada alokasi", () => {
    assert.deepEqual(alokasiPengurangan(batch, 0), []);
  });

  it("total sisa kurang → GalatStok", () => {
    assert.throws(() => alokasiPengurangan(batch, 12), GalatStok);
  });
});

describe("periksaBarisKirim", () => {
  it("hanya baris berselisih tanpa alasan yang dikembalikan", () => {
    const hasil = periksaBarisKirim([
      { produkId: 1, selisih: 0, alasanSelisih: null },
      { produkId: 2, selisih: -2, alasanSelisih: null },
      { produkId: 3, selisih: 3, alasanSelisih: "salah_catat" },
      { produkId: 4, selisih: 1, alasanSelisih: "" },
    ]);
    assert.deepEqual(hasil, [2, 4]);
  });

  it("semua lengkap → kosong", () => {
    assert.deepEqual(periksaBarisKirim([{ produkId: 1, selisih: -1, alasanSelisih: "rusak" }]), []);
  });
});
