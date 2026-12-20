import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { halamanProduk, halamanTersedia, produkTidakSah } from "../src/features/peringatan/isian-batas";
import type { BarisBatasDto } from "../src/features/peringatan/tipe";

function baris(produkId: number): BarisBatasDto {
  return { produkId, kode: `P-${produkId}`, nama: `Produk ${produkId}`, kategori: { id: 1, nama: "Ban" }, batas: 5, stok: [] };
}

const DATA = Array.from({ length: 120 }, (_, i) => baris(i + 1));

describe("isian batas minimum", () => {
  it("produkTidakSah hanya menyebut isian yang salah, menurut urutan daftar", () => {
    assert.deepEqual(produkTidakSah(DATA, { 80: "-1", 3: "", 10: "7" }), [3, 80]);
    assert.deepEqual(produkTidakSah(DATA, {}), []);
  });

  it("isian produk yang sudah hilang dari daftar tidak dihitung", () => {
    assert.deepEqual(produkTidakSah(DATA, { 999: "-1" }), []);
  });

  it("halamanProduk menunjuk halaman tempat produk berada", () => {
    assert.equal(halamanProduk(DATA, 50, 50), 1);
    assert.equal(halamanProduk(DATA, 51, 50), 2);
    assert.equal(halamanProduk(DATA, 999, 50), null);
  });

  it("halamanTersedia kembali ke halaman terakhir saat data berkurang", () => {
    assert.equal(halamanTersedia(3, 120, 50), 3);
    assert.equal(halamanTersedia(3, 100, 50), 2);
    assert.equal(halamanTersedia(3, 0, 50), 1);
  });
});
