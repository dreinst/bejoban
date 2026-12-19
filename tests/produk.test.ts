import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bolehBukaHalaman } from "../src/features/auth/peran";
import {
  keSatuanDasar,
  pecahStok,
  prefixDariNamaKategori,
  saranKodeBerikutnya,
} from "../src/features/produk/server/satuan";
import { skemaProdukBaru, skemaProdukUbah, skemaSatuanProduk } from "../src/features/produk/skema";
import { opsiJoi } from "../src/lib/api";

const KARTON = { nama: "karton", isi: 12 };
const PCS = { nama: "pcs", isi: 1 };

describe("keSatuanDasar", () => {
  it("2 lusin isi 12 → 24", () => {
    assert.equal(keSatuanDasar(2, 12), 24);
  });

  it("5 pcs isi 1 → 5", () => {
    assert.equal(keSatuanDasar(5, 1), 5);
  });

  it("1 karton isi 24 → 24", () => {
    assert.equal(keSatuanDasar(1, 24), 24);
  });

  for (const jumlah of [0, -1, 1.5]) {
    it(`jumlah ${jumlah} melempar RangeError`, () => {
      assert.throws(() => keSatuanDasar(jumlah, 12), RangeError);
    });
  }

  for (const isi of [0, 1.5]) {
    it(`isi ${isi} melempar RangeError`, () => {
      assert.throws(() => keSatuanDasar(2, isi), RangeError);
    });
  }
});

describe("pecahStok", () => {
  it("memecah ke karton dan pcs", () => {
    assert.equal(pecahStok(27, [KARTON, PCS]), "2 karton + 3 pcs");
  });

  it("stok 0 menjadi 0 pcs", () => {
    assert.equal(pecahStok(0, [KARTON, PCS]), "0 pcs");
  });

  it("tanpa sisa pcs tidak menampilkan pcs", () => {
    assert.equal(pecahStok(24, [KARTON, PCS]), "2 karton");
  });

  it("kurang dari satu karton tetap pcs", () => {
    assert.equal(pecahStok(5, [KARTON, PCS]), "5 pcs");
  });

  it("memakai satuan terbesar dulu dan melewati yang hasilnya 0", () => {
    const satuan = [PCS, { nama: "lusin", isi: 12 }, { nama: "karton", isi: 24 }];
    assert.equal(pecahStok(27, satuan), "1 karton + 3 pcs");
    assert.equal(pecahStok(39, satuan), "1 karton + 1 lusin + 3 pcs");
  });

  it("tanpa daftar satuan tetap pcs", () => {
    assert.equal(pecahStok(7, []), "7 pcs");
  });
});

describe("saranKodeBerikutnya", () => {
  it("menaikkan nomor terbesar", () => {
    assert.equal(saranKodeBerikutnya(["BAN-0001", "BAN-0295"], "BAN"), "BAN-0296");
  });

  it("kosong memakai cadangan", () => {
    assert.equal(saranKodeBerikutnya([], "OLI"), "OLI-0001");
  });

  it("mengikuti prefix yang paling sering dipakai", () => {
    assert.equal(saranKodeBerikutnya(["OLI-0020", "OLI-0003", "X-0900"], "OLI"), "OLI-0021");
  });

  it("mengabaikan kode yang tidak berpola dan mempertahankan lebar nomor", () => {
    assert.equal(saranKodeBerikutnya(["VARIASI", "VLG-00009"], "VLG"), "VLG-00010");
    assert.equal(saranKodeBerikutnya(["VARIASI"], "VAR"), "VAR-0001");
  });

  it("prefix ber-tanda hubung tetap utuh", () => {
    assert.equal(saranKodeBerikutnya(["BAN-DLM-0009"], "BAN"), "BAN-DLM-0010");
  });
});

describe("prefixDariNamaKategori", () => {
  it("tiga huruf pertama, huruf besar", () => {
    assert.equal(prefixDariNamaKategori("Oli dan cairan"), "OLI");
    assert.equal(prefixDariNamaKategori("ban"), "BAN");
    assert.equal(prefixDariNamaKategori("--"), "PRD");
  });
});

describe("skema produk", () => {
  it("kode diubah ke huruf besar sebelum divalidasi", () => {
    const { value, error } = skemaProdukBaru.validate(
      { kode: "ban-0296", nama: "Ban", kategoriId: 1, hargaAcuan: 850000 },
      opsiJoi,
    );
    assert.equal(error, undefined);
    assert.equal(value.kode, "BAN-0296");
    assert.equal(value.batasMinimum, 0);
  });

  it("harga acuan harus bulat lebih dari 0", () => {
    const { error } = skemaProdukBaru.validate(
      { kode: "BAN-1", nama: "Ban", kategoriId: 1, hargaAcuan: 0 },
      opsiJoi,
    );
    assert.equal(error?.details[0].message, "Harga acuan harus angka bulat lebih dari 0");
  });

  it("kategori kosong atau bukan angka sama-sama berpesan 'wajib dipilih'", () => {
    const tanpaKategori = { kode: "BAN-1", nama: "Ban", hargaAcuan: 850000 };
    const kosong = skemaProdukBaru.validate(tanpaKategori, opsiJoi).error;
    const bukanAngka = skemaProdukBaru.validate({ ...tanpaKategori, kategoriId: "abc" }, opsiJoi).error;
    assert.equal(kosong?.details[0].message, "Kategori wajib dipilih");
    assert.equal(bukanAngka?.details[0].message, "Kategori wajib dipilih");
  });

  it("ubah produk butuh minimal satu field", () => {
    const { error } = skemaProdukUbah.validate({}, opsiJoi);
    assert.ok(error);
  });

  it("satuan produk 1 sampai 5 baris", () => {
    assert.ok(skemaSatuanProduk.validate([], opsiJoi).error);
    const baris = { satuanId: 1, isi: 1, aktif: true };
    assert.ok(skemaSatuanProduk.validate(Array.from({ length: 6 }, () => baris), opsiJoi).error);
    assert.equal(skemaSatuanProduk.validate([baris], opsiJoi).error, undefined);
  });
});

describe("hak akses halaman produk", () => {
  it("admin membuka daftar dan detail produk, tetapi tidak halaman tambah produk", () => {
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/produk"), true);
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/produk/12"), true);
    assert.equal(bolehBukaHalaman({ peran: "admin" }, "/produk/baru"), false);
  });

  it("owner membuka halaman tambah produk", () => {
    assert.equal(bolehBukaHalaman({ peran: "owner" }, "/produk/baru"), true);
  });
});
