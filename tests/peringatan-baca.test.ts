// Tes murni (tanpa database) untuk pembacaan peringatan: saringan tingkat dan hitungan ringkasan.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { susunRingkasan, syaratDaftar } from "../src/features/peringatan/server/baca";

const owner = { peran: "owner" as const, cabangId: null };
const adminKaranglo = { peran: "admin" as const, cabangId: 2 };

describe("syaratDaftar", () => {
  it("tingkat habis menyaring stok 0 dan menipis menyaring stok di atas 0 untuk peringatan aktif", () => {
    assert.deepEqual(syaratDaftar(owner, { status: "aktif", tingkat: "habis" }).stokCabang?.jumlah, { equals: 0 });
    assert.deepEqual(syaratDaftar(owner, { status: "aktif", tingkat: "menipis" }).stokCabang?.jumlah, { gt: 0 });
  });

  it("tingkat diabaikan untuk riwayat (status ditutup)", () => {
    const syarat = syaratDaftar(owner, { status: "ditutup", tingkat: "habis" });
    assert.equal(syarat.stokCabang?.jumlah, undefined);
    assert.equal(syarat.status, "ditutup");
  });

  it("admin selalu dibatasi ke cabangnya walau mengirim cabang lain", () => {
    assert.equal(syaratDaftar(adminKaranglo, { cabangId: 1 }).stokCabang?.cabangId, 2);
  });
});

describe("susunRingkasan", () => {
  const cabang = [
    { id: 1, nama: "Toko Utama" },
    { id: 2, nama: "Karanglo" },
  ];

  it("menghitung total, habis, dan per cabang dari stok peringatan aktif", () => {
    const hasil = susunRingkasan(cabang, [
      { cabangId: 1, jumlah: 0 },
      { cabangId: 1, jumlah: 3 },
      { cabangId: 2, jumlah: 0 },
    ]);
    assert.deepEqual(hasil, {
      totalAktif: 3,
      totalHabis: 2,
      perCabang: [
        { cabangId: 1, nama: "Toko Utama", jumlah: 2, habis: 1 },
        { cabangId: 2, nama: "Karanglo", jumlah: 1, habis: 1 },
      ],
    });
  });

  it("cabang tanpa peringatan tetap muncul dengan angka 0", () => {
    const hasil = susunRingkasan(cabang, []);
    assert.equal(hasil.totalAktif, 0);
    assert.equal(hasil.totalHabis, 0);
    assert.deepEqual(
      hasil.perCabang.map((c) => [c.jumlah, c.habis]),
      [
        [0, 0],
        [0, 0],
      ],
    );
  });
});
