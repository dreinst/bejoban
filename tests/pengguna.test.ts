// Aturan kelola pengguna yang tidak butuh database: skema isian, cabang wajib, owner aktif terakhir,
// akun nonaktif ditolak, dan nama tampil. Versi MySQL ada di pengguna-db.test.ts.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  alasanTolakAkun,
  bolehBukaHalaman,
  namaTampil,
  sesiMasihSesuai,
  type Sesi,
} from "../src/features/auth/peran";
import { cabangUntukPeran, cekGantiSandiOleh, cekPerubahanAkun } from "../src/features/pengguna/aturan";
import {
  skemaPenggunaBaru,
  skemaPenggunaUbah,
  skemaSandiPengguna,
  skemaSandiSendiri,
} from "../src/features/pengguna/skema";
import { opsiJoi } from "../src/lib/api";

const owner: Sesi = { uid: 1, peran: "owner", cabangId: null, username: "owner.contoh" };
const admin: Sesi = { uid: 2, peran: "admin", cabangId: 1, username: "admin.batu.contoh" };

const akunBaru = { nama: "Rina", username: "rina.batu", peran: "admin", cabangId: 1, sandi: "sandi-awal-1" };

function galatKolom(hasil: { error?: { details: { path: (string | number)[]; message: string }[] } }) {
  return Object.fromEntries((hasil.error?.details ?? []).map((d) => [d.path.join("."), d.message]));
}

describe("skema tambah akun", () => {
  it("menerima isian lengkap dan menyimpan username huruf kecil", () => {
    const { value, error } = skemaPenggunaBaru.validate({ ...akunBaru, username: "  Rina.Batu " }, opsiJoi);
    assert.equal(error, undefined);
    assert.equal(value.username, "rina.batu");
  });

  it("admin wajib memilih cabang", () => {
    const tanpa = galatKolom(skemaPenggunaBaru.validate({ ...akunBaru, cabangId: null }, opsiJoi));
    assert.equal(tanpa.cabangId, "Cabang wajib dipilih untuk admin");
    const hilang = galatKolom(skemaPenggunaBaru.validate({ ...akunBaru, cabangId: undefined }, opsiJoi));
    assert.equal(hilang.cabangId, "Cabang wajib dipilih untuk admin");
  });

  it("owner tidak terikat cabang, nilai cabang dibuang", () => {
    const { value, error } = skemaPenggunaBaru.validate({ ...akunBaru, peran: "owner", cabangId: 2 }, opsiJoi);
    assert.equal(error, undefined);
    assert.equal(value.cabangId, undefined);
  });

  it("username, nama, dan sandi punya batas", () => {
    const g = galatKolom(
      skemaPenggunaBaru.validate({ ...akunBaru, username: "ri na", nama: "", sandi: "pendek" }, opsiJoi),
    );
    assert.match(g.username, /huruf kecil/);
    assert.equal(g.nama, "Nama wajib diisi");
    assert.equal(g.sandi, "Kata sandi minimal 8 karakter");
    assert.ok(galatKolom(skemaPenggunaBaru.validate({ ...akunBaru, nama: "x".repeat(61) }, opsiJoi)).nama);
    assert.ok(galatKolom(skemaPenggunaBaru.validate({ ...akunBaru, username: "ab" }, opsiJoi)).username);
  });

  it("sandi lebih dari 72 byte ditolak karena bcrypt akan memotongnya", () => {
    assert.ok(galatKolom(skemaSandiPengguna.validate({ sandiBaru: "é".repeat(37) }, opsiJoi)).sandiBaru);
    assert.equal(skemaSandiPengguna.validate({ sandiBaru: "a".repeat(72) }, opsiJoi).error, undefined);
  });

  it("ubah akun wajib membawa minimal satu perubahan", () => {
    assert.ok(skemaPenggunaUbah.validate({}, opsiJoi).error);
    assert.equal(skemaPenggunaUbah.validate({ aktif: false }, opsiJoi).error, undefined);
  });
});

describe("ganti sandi sendiri", () => {
  it("wajib menyertakan sandi lama", () => {
    const g = galatKolom(skemaSandiSendiri.validate({ sandiBaru: "sandi-baru-1" }, opsiJoi));
    assert.equal(g.sandiLama, "Kata sandi lama wajib diisi");
  });

  it("sandi baru harus berbeda dari sandi lama", () => {
    const g = galatKolom(skemaSandiSendiri.validate({ sandiLama: "sandi-lama-1", sandiBaru: "sandi-lama-1" }, opsiJoi));
    assert.equal(g.sandiBaru, "Kata sandi baru harus berbeda dari kata sandi lama");
  });

  it("owner tidak bisa mengatur ulang sandinya sendiri tanpa sandi lama", () => {
    assert.equal(cekGantiSandiOleh(owner.uid, owner.uid)?.kolom, "sandiBaru");
    assert.equal(cekGantiSandiOleh(owner.uid, admin.uid), null);
  });
});

describe("aturan cabang dan owner aktif", () => {
  it("cabang wajib untuk admin dan selalu null untuk owner", () => {
    assert.deepEqual(cabangUntukPeran("admin", null), { kolom: "cabangId", pesan: "Cabang wajib dipilih untuk admin" });
    assert.deepEqual(cabangUntukPeran("admin", 2), { cabangId: 2 });
    assert.deepEqual(cabangUntukPeran("owner", 2), { cabangId: null });
  });

  const ownerLain = { id: 5, peran: "owner" as const, cabangId: null, aktif: true };

  it("owner aktif terakhir tidak bisa dinonaktifkan atau diturunkan jadi admin", () => {
    assert.equal(cekPerubahanAkun(owner.uid, ownerLain, { peran: "owner", aktif: false }, 0)?.kolom, "aktif");
    assert.equal(cekPerubahanAkun(owner.uid, ownerLain, { peran: "admin", aktif: true }, 0)?.kolom, "peran");
    assert.equal(cekPerubahanAkun(owner.uid, ownerLain, { peran: "owner", aktif: false }, 1), null);
  });

  it("owner tidak bisa menonaktifkan atau mengubah peran dirinya sendiri", () => {
    const diri = { id: owner.uid, peran: "owner" as const, cabangId: null, aktif: true };
    assert.match(cekPerubahanAkun(owner.uid, diri, { peran: "owner", aktif: false }, 3)?.pesan ?? "", /sendiri/);
    assert.match(cekPerubahanAkun(owner.uid, diri, { peran: "admin", aktif: true }, 3)?.pesan ?? "", /sendiri/);
    assert.equal(cekPerubahanAkun(owner.uid, diri, { peran: "owner", aktif: true }, 0), null);
  });

  it("admin bebas dinonaktifkan dan diaktifkan lagi", () => {
    const akun = { id: 9, peran: "admin" as const, cabangId: 1, aktif: true };
    assert.equal(cekPerubahanAkun(owner.uid, akun, { peran: "admin", aktif: false }, 0), null);
    assert.equal(cekPerubahanAkun(owner.uid, { ...akun, aktif: false }, { peran: "admin", aktif: true }, 0), null);
  });
});

describe("akun nonaktif dan sesi", () => {
  it("akun nonaktif ditolak masuk dan sesinya berakhir", () => {
    assert.equal(alasanTolakAkun({ aktif: false, peran: "admin", cabangId: 1 }), "nonaktif");
    assert.equal(alasanTolakAkun({ aktif: false, peran: "owner", cabangId: null }), "nonaktif");
    assert.equal(alasanTolakAkun({ aktif: true, peran: "admin", cabangId: null }), "tanpa-cabang");
    assert.equal(alasanTolakAkun({ aktif: true, peran: "admin", cabangId: 1 }), null);
  });

  it("token dengan peran atau cabang lama tidak lagi sah", () => {
    assert.equal(sesiMasihSesuai(admin, { peran: "admin", cabangId: 1 }), true);
    assert.equal(sesiMasihSesuai(admin, { peran: "admin", cabangId: 2 }), false);
    assert.equal(sesiMasihSesuai(admin, { peran: "owner", cabangId: null }), false);
    // Owner yang di database masih menyimpan cabang lama tetap dianggap owner tanpa cabang.
    assert.equal(sesiMasihSesuai(owner, { peran: "owner", cabangId: 1 }), true);
  });

  it("kelola pengguna khusus owner, ganti sandi sendiri untuk semua peran", () => {
    assert.equal(bolehBukaHalaman(owner, "/pengguna"), true);
    assert.equal(bolehBukaHalaman(admin, "/pengguna"), false);
    assert.equal(bolehBukaHalaman(admin, "/akun"), true);
  });
});

describe("nama tampil", () => {
  it("memakai nama, jatuh ke username kalau nama kosong", () => {
    assert.equal(namaTampil({ nama: "Rina Wulandari", username: "admin.batu.contoh" }), "Rina Wulandari");
    assert.equal(namaTampil({ nama: null, username: "admin.batu.contoh" }), "admin.batu.contoh");
    assert.equal(namaTampil({ nama: "   ", username: "admin.batu.contoh" }), "admin.batu.contoh");
    assert.equal(namaTampil({ username: "owner.contoh" }), "owner.contoh");
  });
});
