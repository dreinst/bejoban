import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alokasiPengurangan, hitungSelisih, periksaBarisKirim } from "../src/features/opname/server/koreksi";
import { skemaKembalikan, skemaMuatProduk, skemaSimpanItem } from "../src/features/opname/skema";
import { GalatStok } from "../src/features/stok/fifo";
import { opsiJoi } from "../src/lib/api";

const tgl = (s: string) => new Date(`${s}T03:00:00Z`);

describe("hitungSelisih", () => {
  it("fisik kurang dari sistem → minus", () => {
    assert.equal(hitungSelisih(8, 10), -2);
  });

  it("fisik lebih dari sistem → plus", () => {
    assert.equal(hitungSelisih(13, 10), 3);
  });

  it("sama → 0", () => {
    assert.equal(hitungSelisih(10, 10), 0);
  });
});

describe("alokasiPengurangan", () => {
  const batch = [
    { id: 3, sisa: 5, tanggalMasuk: tgl("2026-11-20") },
    { id: 1, sisa: 2, tanggalMasuk: tgl("2026-10-01") },
    { id: 2, sisa: 4, tanggalMasuk: tgl("2026-11-01") },
  ];

  it("satu batch sisa 20, kurangi 5 → satu entri", () => {
    assert.deepEqual(alokasiPengurangan([{ id: 4, sisa: 20, tanggalMasuk: tgl("2026-11-01") }], 5), [{ batchId: 4, kurang: 5 }]);
  });

  it("tiga batch sisa 2, 5, 10 dengan tanggal berbeda, kurangi 8 → 2, 5, 1", () => {
    const tiga = [
      { id: 12, sisa: 10, tanggalMasuk: tgl("2026-11-20") },
      { id: 10, sisa: 2, tanggalMasuk: tgl("2026-10-01") },
      { id: 11, sisa: 5, tanggalMasuk: tgl("2026-11-01") },
    ];
    assert.deepEqual(alokasiPengurangan(tiga, 8), [
      { batchId: 10, kurang: 2 },
      { batchId: 11, kurang: 5 },
      { batchId: 12, kurang: 1 },
    ]);
  });

  it("total sisa 7, kurangi 10 → GalatStok", () => {
    const tujuh = [
      { id: 1, sisa: 2, tanggalMasuk: tgl("2026-10-01") },
      { id: 2, sisa: 5, tanggalMasuk: tgl("2026-11-01") },
    ];
    assert.throws(() => alokasiPengurangan(tujuh, 10), GalatStok);
  });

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

/** Kunci field yang ditolak Joi, misalnya "baris.0.stokFisik". */
function fieldDitolak(hasil: { error?: { details: { path: (string | number)[] }[] } }): string[] {
  return (hasil.error?.details ?? []).map((d) => d.path.join(".")).sort();
}

describe("skema Joi opname", () => {
  it("baris: stok fisik negatif dan pecahan, alasan di luar daftar, keterangan 201 karakter → ditolak per field", () => {
    const hasil = skemaSimpanItem.validate(
      {
        baris: [
          { produkId: 1, stokFisik: -1 },
          { produkId: 2, stokFisik: 1.5 },
          { produkId: 3, stokFisik: 4, alasanSelisih: "dicuri" },
          { produkId: 4, stokFisik: 4, alasanSelisih: "rusak", keteranganSelisih: "x".repeat(201) },
        ],
      },
      opsiJoi,
    );
    assert.deepEqual(fieldDitolak(hasil), [
      "baris.0.stokFisik",
      "baris.1.stokFisik",
      "baris.2.alasanSelisih",
      "baris.3.keteranganSelisih",
    ]);
  });

  it("keterangan tepat 200 karakter dan stok fisik 0 → diterima", () => {
    const hasil = skemaSimpanItem.validate(
      { baris: [{ produkId: 1, stokFisik: 0, alasanSelisih: "hilang", keteranganSelisih: "x".repeat(200) }] },
      opsiJoi,
    );
    assert.equal(hasil.error, undefined);
  });

  it("selisih dari klien tidak diterima: server yang menghitung", () => {
    const hasil = skemaSimpanItem.validate({ baris: [{ produkId: 1, stokFisik: 8, selisih: 99 }] }, opsiJoi);
    assert.deepEqual(fieldDitolak(hasil), ["baris.0.selisih"]);
  });

  it("kembalikan dengan catatan 4 karakter → ditolak", () => {
    assert.deepEqual(fieldDitolak(skemaKembalikan.validate({ catatan: "abcd" }, opsiJoi)), ["catatan"]);
    assert.deepEqual(fieldDitolak(skemaKembalikan.validate({}, opsiJoi)), ["catatan"]);
  });

  it("muat tanpa semua dan tanpa kategoriId → ditolak; dua pilihan sekaligus → ditolak", () => {
    assert.ok(skemaMuatProduk.validate({}, opsiJoi).error);
    assert.ok(skemaMuatProduk.validate({ semua: true, kategoriId: 2 }, opsiJoi).error);
    assert.equal(skemaMuatProduk.validate({ semua: true }, opsiJoi).error, undefined);
  });
});
