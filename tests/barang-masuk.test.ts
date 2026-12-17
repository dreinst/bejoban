import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hitungBaris, peringatanLunak, putuskanHargaBatch } from "../src/features/barang-masuk/server/hitung";
import { skemaBarangMasuk } from "../src/features/barang-masuk/skema";
import { opsiJoi } from "../src/lib/api";

const SATU_HARI_MS = 24 * 60 * 60 * 1000;

describe("hitungBaris", () => {
  it("2 karton isi 12 @ Rp1.080.000 → 24 pcs, harga beli Rp90.000", () => {
    assert.deepEqual(hitungBaris({ jumlah: 2, isi: 12, hargaBeliSatuan: 1_080_000 }), {
      jumlahPcs: 24,
      hargaBeliPcs: 90_000,
    });
  });

  it("pcs: isi 1 tidak mengubah angka", () => {
    assert.deepEqual(hitungBaris({ jumlah: 20, isi: 1, hargaBeliSatuan: 900_000 }), {
      jumlahPcs: 20,
      hargaBeliPcs: 900_000,
    });
  });

  it("harga per pcs dibulatkan ke terdekat: 100.000 / 12 → 8.333", () => {
    assert.equal(hitungBaris({ jumlah: 1, isi: 12, hargaBeliSatuan: 100_000 }).hargaBeliPcs, 8_333);
  });

  it("isi 7 @ Rp100.000 (tidak habis dibagi) → dibulatkan ke terdekat 14.286", () => {
    assert.equal(hitungBaris({ jumlah: 1, isi: 7, hargaBeliSatuan: 100_000 }).hargaBeliPcs, 14_286);
  });

  it("jumlah 0, -1, dan 1.5 → RangeError", () => {
    for (const jumlah of [0, -1, 1.5]) {
      assert.throws(() => hitungBaris({ jumlah, isi: 1, hargaBeliSatuan: 1_000 }), RangeError);
    }
  });

  it("isi 0 → RangeError, bukan harga Infinity", () => {
    assert.throws(() => hitungBaris({ jumlah: 1, isi: 0, hargaBeliSatuan: 1_000 }), RangeError);
  });

  it("tepat setengah dibulatkan ke atas: 15 / 2 → 8", () => {
    assert.equal(hitungBaris({ jumlah: 1, isi: 2, hargaBeliSatuan: 15 }).hargaBeliPcs, 8);
  });
});

describe("putuskanHargaBatch", () => {
  it("harga sama dengan acuan → batch harga itu, tanpa pengajuan", () => {
    assert.deepEqual(putuskanHargaBatch({ hargaJual: 850_000, hargaAcuan: 850_000, peran: "admin" }), {
      hargaBatch: 850_000,
      buatPengajuan: false,
      ubahAcuan: false,
    });
  });

  it("admin input harga beda → batch harga acuan dan pengajuan", () => {
    assert.deepEqual(putuskanHargaBatch({ hargaJual: 900_000, hargaAcuan: 850_000, peran: "admin" }), {
      hargaBatch: 850_000,
      buatPengajuan: true,
      ubahAcuan: false,
    });
  });

  it("owner input harga beda → batch harga baru dan acuan ikut berubah", () => {
    assert.deepEqual(putuskanHargaBatch({ hargaJual: 900_000, hargaAcuan: 850_000, peran: "owner" }), {
      hargaBatch: 900_000,
      buatPengajuan: false,
      ubahAcuan: true,
    });
  });

  it("admin, produk tanpa harga acuan → batch harga input, pengajuan, acuan belum diisi", () => {
    assert.deepEqual(putuskanHargaBatch({ hargaJual: 120_000, hargaAcuan: null, peran: "admin" }), {
      hargaBatch: 120_000,
      buatPengajuan: true,
      ubahAcuan: false,
    });
  });

  it("owner, produk tanpa harga acuan → batch harga input dan langsung menjadi acuan", () => {
    assert.deepEqual(putuskanHargaBatch({ hargaJual: 120_000, hargaAcuan: null, peran: "owner" }), {
      hargaBatch: 120_000,
      buatPengajuan: false,
      ubahAcuan: true,
    });
  });
});

describe("peringatanLunak", () => {
  it("harga wajar → tanpa peringatan", () => {
    assert.deepEqual(peringatanLunak({ hargaJual: 100_000, hargaBeliPcs: 90_000, hargaAcuan: 100_000 }), []);
  });

  it("harga jual sama dengan harga beli → peringatan rugi", () => {
    assert.equal(peringatanLunak({ hargaJual: 90_000, hargaBeliPcs: 90_000, hargaAcuan: 90_000 }).length, 1);
  });

  it("selisih tepat 30% dari acuan → belum diperingatkan", () => {
    assert.deepEqual(peringatanLunak({ hargaJual: 130_000, hargaBeliPcs: 90_000, hargaAcuan: 100_000 }), []);
  });

  it("selisih lebih dari 30% (naik atau turun) → diperingatkan", () => {
    assert.equal(peringatanLunak({ hargaJual: 131_000, hargaBeliPcs: 90_000, hargaAcuan: 100_000 }).length, 1);
    assert.equal(peringatanLunak({ hargaJual: 69_000, hargaBeliPcs: 50_000, hargaAcuan: 100_000 }).length, 1);
  });

  it("rugi dan selisih besar → dua peringatan", () => {
    assert.equal(peringatanLunak({ hargaJual: 50_000, hargaBeliPcs: 60_000, hargaAcuan: 100_000 }).length, 2);
  });

  it("tanpa harga acuan → hanya cek rugi", () => {
    assert.deepEqual(peringatanLunak({ hargaJual: 500_000, hargaBeliPcs: 90_000, hargaAcuan: null }), []);
  });
});

describe("skemaBarangMasuk", () => {
  const barisSah = { produkId: 41, satuanId: 3, jumlah: 2, hargaBeliSatuan: 1_080_000, hargaJual: 120_000 };
  const dokumen = (ubah: Record<string, unknown> = {}, baris: Record<string, unknown> = {}) => ({
    pemasok: "PT Distributor Ban",
    jenisPemasok: "distributor",
    tanggalPesan: "2026-12-02",
    baris: [{ ...barisSah, ...baris }],
    ...ubah,
  });
  const galat = (nilai: unknown) => skemaBarangMasuk.validate(nilai, opsiJoi).error?.details.map((d) => d.path.join("."));

  it("dokumen sah lolos dan tanggal terima diisi sekarang", () => {
    const { value, error } = skemaBarangMasuk.validate(dokumen(), opsiJoi);
    assert.equal(error, undefined);
    assert.ok(value?.tanggalTerima instanceof Date);
  });

  it("harga kosong → galat di baris", () => {
    assert.deepEqual(galat(dokumen({}, { hargaJual: undefined })), ["baris.0.hargaJual"]);
  });

  it("jumlah negatif atau 0 → galat jumlah", () => {
    assert.deepEqual(galat(dokumen({}, { jumlah: -1 })), ["baris.0.jumlah"]);
    assert.deepEqual(galat(dokumen({}, { jumlah: 0 })), ["baris.0.jumlah"]);
  });

  it("tanggal terima besok → galat dengan pesan Bahasa Indonesia", () => {
    const { error } = skemaBarangMasuk.validate(
      dokumen({ tanggalTerima: new Date(Date.now() + SATU_HARI_MS) }),
      opsiJoi,
    );
    assert.equal(error?.details[0]?.message, "Tanggal terima tidak boleh di masa depan");
  });

  it("tanggal terima sebelum tanggal pesan → galat", () => {
    const { error } = skemaBarangMasuk.validate(
      dokumen({ tanggalPesan: "2026-12-05", tanggalTerima: "2026-12-04T03:00:00Z" }),
      opsiJoi,
    );
    assert.equal(error?.details[0]?.message, "Tanggal terima tidak boleh sebelum tanggal pesan");
  });

  it("tanggal terima di hari yang sama dengan tanggal pesan, pagi WIB → lolos", () => {
    // 06.30 WIB = 23.30 UTC hari sebelumnya; tetap tanggal yang sama di WIB.
    assert.equal(galat(dokumen({ tanggalPesan: "2026-12-05", tanggalTerima: "2026-12-04T23:30:00Z" })), undefined);
  });

  it("produk sama dua kali → galat ganda", () => {
    const { error } = skemaBarangMasuk.validate({ ...dokumen(), baris: [barisSah, barisSah] }, opsiJoi);
    assert.equal(error?.details[0]?.message, "Produk yang sama hanya boleh muncul sekali dalam satu dokumen");
  });

  it("pemasok kosong atau 101 karakter → galat pemasok", () => {
    assert.deepEqual(galat(dokumen({ pemasok: "" })), ["pemasok"]);
    assert.deepEqual(galat(dokumen({ pemasok: "a".repeat(101) })), ["pemasok"]);
    assert.equal(galat(dokumen({ pemasok: "a".repeat(100) })), undefined);
  });

  it("jenis pemasok selain distributor dan rekanan → galat jenisPemasok", () => {
    assert.deepEqual(galat(dokumen({ jenisPemasok: "pabrik" })), ["jenisPemasok"]);
    assert.equal(galat(dokumen({ jenisPemasok: "rekanan" })), undefined);
  });

  it("51 baris → galat di baris; 50 baris lolos", () => {
    const banyak = (n: number) => Array.from({ length: n }, (_, i) => ({ ...barisSah, produkId: i + 1 }));
    assert.deepEqual(galat({ ...dokumen(), baris: banyak(51) }), ["baris"]);
    assert.equal(galat({ ...dokumen(), baris: banyak(50) }), undefined);
  });

  it("tanpa baris → galat", () => {
    assert.deepEqual(galat({ ...dokumen(), baris: [] }), ["baris"]);
  });
});
