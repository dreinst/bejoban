import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { batchTerdepan, cekInvarian, GalatStok, pecahFifo, urutFifo, type Batch } from "../src/features/stok/fifo";
import { statusCabang, statusTerburuk } from "../src/features/stok/status";

const tgl = (s: string) => new Date(`${s}T03:00:00Z`);

describe("FIFO", () => {
  // Contoh kasus Aira di papan "Aturan Harga dan FIFO": ban A.
  it("contoh ban A: 4 Nov beli 3, B1 sisa 1 dan B2 sisa 100, dipecah dua baris", () => {
    const batches: Batch[] = [
      { id: 2, sisa: 100, hargaJual: 120000, tanggalMasuk: tgl("2026-11-02") },
      { id: 1, sisa: 1, hargaJual: 100000, tanggalMasuk: tgl("2026-10-01") },
    ];
    assert.deepEqual(pecahFifo(batches, 3), [
      { batchId: 1, jumlah: 1, harga: 100000 },
      { batchId: 2, jumlah: 2, harga: 120000 },
    ]);
  });

  it("batch tertua yang cukup dipakai sendirian", () => {
    const batches: Batch[] = [
      { id: 1, sisa: 20, hargaJual: 100000, tanggalMasuk: tgl("2026-10-01") },
      { id: 2, sisa: 100, hargaJual: 120000, tanggalMasuk: tgl("2026-11-02") },
    ];
    assert.deepEqual(pecahFifo(batches, 18), [{ batchId: 1, jumlah: 18, harga: 100000 }]);
  });

  it("batch kosong dilewati", () => {
    const batches: Batch[] = [
      { id: 1, sisa: 0, hargaJual: 100000, tanggalMasuk: tgl("2026-10-01") },
      { id: 2, sisa: 5, hargaJual: 120000, tanggalMasuk: tgl("2026-11-02") },
    ];
    assert.deepEqual(pecahFifo(batches, 2), [{ batchId: 2, jumlah: 2, harga: 120000 }]);
  });

  it("tanggal sama diurutkan menurut id", () => {
    const sama = tgl("2026-11-01");
    const urut = urutFifo([
      { id: 9, tanggalMasuk: sama },
      { id: 3, tanggalMasuk: sama },
    ]);
    assert.deepEqual(
      urut.map((b) => b.id),
      [3, 9],
    );
  });

  it("stok kurang atau jumlah tidak sah ditolak", () => {
    const batches: Batch[] = [{ id: 1, sisa: 2, hargaJual: 1, tanggalMasuk: tgl("2026-10-01") }];
    assert.throws(() => pecahFifo(batches, 3), GalatStok);
    assert.throws(() => pecahFifo(batches, 0), GalatStok);
    assert.throws(() => pecahFifo(batches, 1.5), GalatStok);
  });

  it("batch terdepan adalah yang tertua dan masih bersisa", () => {
    const b = batchTerdepan([
      { id: 1, sisa: 0, tanggalMasuk: tgl("2026-10-01") },
      { id: 2, sisa: 3, tanggalMasuk: tgl("2026-11-02") },
      { id: 3, sisa: 4, tanggalMasuk: tgl("2026-11-20") },
    ]);
    assert.equal(b?.id, 2);
    assert.equal(batchTerdepan([{ id: 1, sisa: 0, tanggalMasuk: tgl("2026-10-01") }]), null);
  });

  it("invarian: stok cabang harus sama dengan total sisa batch", () => {
    const batches = [
      { id: 1, sisa: 2, jumlahAwal: 10 },
      { id: 2, sisa: 5, jumlahAwal: 5 },
    ];
    assert.deepEqual(cekInvarian("ban A", 7, batches), []);
    assert.equal(cekInvarian("ban A", 8, batches).length, 1);
    assert.equal(cekInvarian("ban A", 11, [{ id: 1, sisa: 11, jumlahAwal: 10 }]).length, 1);
  });
});

describe("status stok", () => {
  it("habis, menipis (<= batas), aman", () => {
    assert.equal(statusCabang(0, 4), "habis");
    assert.equal(statusCabang(4, 4), "menipis");
    assert.equal(statusCabang(5, 4), "aman");
  });

  it("status produk mengikuti cabang paling kritis", () => {
    assert.equal(statusTerburuk(["aman", "habis"]), "habis");
    assert.equal(statusTerburuk(["menipis", "aman"]), "menipis");
    assert.equal(statusTerburuk(["aman", "aman"]), "aman");
  });
});
