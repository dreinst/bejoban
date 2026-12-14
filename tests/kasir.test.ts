import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hitungItemKasir, hitungPerkiraan } from "../src/features/kasir/hitung";
import { skemaTransaksi } from "../src/features/kasir/skema";
import { validasi } from "../src/lib/api";

describe("keranjang kasir", () => {
  it("menghitung jasa tanpa batch dan mempertahankan harga FIFO barang", () => {
    assert.equal(hitungItemKasir({ tipe: "jasa", hargaJasa: "50000", batch: [] }, 2), "100000");
    assert.equal(hitungItemKasir({ tipe: "barang", hargaJasa: null, batch: [{ sisa: 2, harga: "100000" }, { sisa: 3, harga: "120000" }] }, 3), "320000");
    assert.equal(hitungItemKasir({ tipe: "jasa", hargaJasa: null, batch: [] }, 1), null);
    assert.equal(hitungItemKasir({ tipe: "jasa", hargaJasa: "0", batch: [] }, 1), null);
    assert.equal(hitungItemKasir({ tipe: "jasa", hargaJasa: "50000", batch: [] }, 0), null);
    assert.equal(hitungItemKasir({ tipe: "jasa", hargaJasa: "50000", batch: [] }, 1.5), null);
  });

  it("menghitung harga dari batch tertua dan berhenti saat stok kurang", () => {
    const batch = [{ sisa: 2, harga: "100000" }, { sisa: 3, harga: "120000" }];
    assert.equal(hitungPerkiraan(batch, 3), "320000");
    assert.equal(hitungPerkiraan(batch, 5), "560000");
    assert.equal(hitungPerkiraan(batch, 6), null);
    assert.equal(hitungPerkiraan(batch, 0), null);
  });

  it("menolak baris ganda dan jumlah tidak sah sebelum transaksi dibuat", () => {
    const dasar = { metodeBayar: "tunai", perkiraanTotal: "200000", idempotencyKey: "da44471b-0b18-4f8f-baa9-5a70c6c2f9b5" };
    assert.throws(() => validasi(skemaTransaksi, { ...dasar, baris: [{ produkId: 1, jumlah: 1 }, { produkId: 1, jumlah: 2 }] }));
    assert.throws(() => validasi(skemaTransaksi, { ...dasar, baris: [{ produkId: 1, jumlah: 0 }] }));
    assert.equal(validasi(skemaTransaksi, { ...dasar, baris: [{ produkId: 1, jumlah: 2 }] }).baris[0].jumlah, 2);
  });
});
