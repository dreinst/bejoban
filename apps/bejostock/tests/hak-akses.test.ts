import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  berandaPeran,
  bolehBukaHalaman,
  bolehKelolaForecasting,
  bolehUbahStokCabang,
  daftarHalaman,
  menuPeran,
  tujuanSesudahMasuk,
  type Sesi,
} from "../src/features/auth/peran";

process.env.SESSION_SECRET ??= "rahasia-khusus-tes-minimal-tiga-puluh-dua-karakter";

const owner: Sesi = { uid: 1, peran: "owner", cabangId: null, username: "owner.contoh" };
const adminBatu: Sesi = { uid: 2, peran: "admin", cabangId: 1, username: "admin.batu.contoh" };
const adminKaranglo: Sesi = { uid: 3, peran: "admin", cabangId: 2, username: "admin.karanglo.contoh" };

describe("hak akses halaman", () => {
  it("halaman owner menolak admin cabang", () => {
    for (const jalur of ["/dashboard", "/forecasting", "/pengaturan", "/kategori", "/laporan", "/log"]) {
      assert.equal(bolehBukaHalaman(owner, jalur), true, jalur);
      assert.equal(bolehBukaHalaman(adminBatu, jalur), false, jalur);
      assert.equal(bolehBukaHalaman(adminKaranglo, jalur), false, jalur);
    }
  });

  it("halaman bersama terbuka untuk semua peran", () => {
    for (const jalur of ["/kasir", "/stok", "/barang-masuk", "/opname", "/peringatan", "/harga", "/produk"]) {
      assert.equal(bolehBukaHalaman(owner, jalur), true, jalur);
      assert.equal(bolehBukaHalaman(adminBatu, jalur), true, jalur);
    }
  });

  it("sub-alamat ikut dijaga, alamat mirip tidak", () => {
    assert.equal(bolehBukaHalaman(adminBatu, "/forecasting/123"), false);
    assert.equal(bolehBukaHalaman(adminBatu, "/forecastingx"), true); // tidak terdaftar, Next memberi 404
  });

  it("beranda: admin ke kasir, owner ke dashboard", () => {
    assert.equal(berandaPeran(adminBatu), "/kasir");
    assert.equal(berandaPeran(owner), "/dashboard");
  });

  it("menu admin tidak memuat halaman khusus owner", () => {
    for (const m of menuPeran("admin")) assert.equal(bolehBukaHalaman(adminBatu, m.jalur), true, m.jalur);
    assert.deepEqual(
      menuPeran("admin").map((m) => m.label),
      ["Kasir", "Stok lintas cabang", "Barang masuk", "Stok opname", "Peringatan stok", "Pengajuan harga"],
    );
    assert.ok(menuPeran("owner").some((m) => m.jalur === "/forecasting"));
  });

  it("setiap halaman terdaftar punya minimal satu peran", () => {
    for (const h of daftarHalaman) assert.ok(h.peran.length > 0, h.jalur);
  });
});

describe("hak akses aksi", () => {
  it("admin cabang hanya boleh mengubah stok cabangnya sendiri", () => {
    assert.equal(bolehUbahStokCabang(adminBatu, 1), true);
    assert.equal(bolehUbahStokCabang(adminBatu, 2), false);
    assert.equal(bolehUbahStokCabang(adminKaranglo, 2), true);
    assert.equal(bolehUbahStokCabang(adminKaranglo, 1), false);
  });

  it("owner boleh mengubah stok semua cabang", () => {
    assert.equal(bolehUbahStokCabang(owner, 1), true);
    assert.equal(bolehUbahStokCabang(owner, 2), true);
  });

  it("admin tanpa cabang tidak boleh mengubah stok mana pun", () => {
    const rusak: Sesi = { uid: 9, peran: "admin", cabangId: null, username: "x" };
    assert.equal(bolehUbahStokCabang(rusak, 1), false);
  });

  it("forecasting hanya owner", () => {
    assert.equal(bolehKelolaForecasting(owner), true);
    assert.equal(bolehKelolaForecasting(adminBatu), false);
  });
});

describe("tujuan sesudah masuk", () => {
  it("memakai alamat tujuan internal yang boleh dibuka", () => {
    assert.equal(tujuanSesudahMasuk(adminBatu, "/stok?q=ban"), "/stok?q=ban");
    assert.equal(tujuanSesudahMasuk(owner, "/forecasting"), "/forecasting");
  });

  it("menolak alamat luar, alamat terlarang, dan alamat tak dikenal", () => {
    assert.equal(tujuanSesudahMasuk(adminBatu, "https://contoh.test"), "/kasir");
    assert.equal(tujuanSesudahMasuk(adminBatu, "//contoh.test"), "/kasir");
    assert.equal(tujuanSesudahMasuk(adminBatu, "/\\contoh.test"), "/kasir");
    assert.equal(tujuanSesudahMasuk(adminBatu, "/forecasting"), "/kasir");
    assert.equal(tujuanSesudahMasuk(owner, "/masuk"), "/dashboard");
    assert.equal(tujuanSesudahMasuk(owner, null), "/dashboard");
  });
});

describe("token sesi", () => {
  it("token sah terbaca kembali", async () => {
    const { bacaToken, buatToken } = await import("../src/features/auth/token");
    const hasil = await bacaToken(await buatToken({ uid: 2, peran: "admin", cabangId: 1 }));
    assert.equal(hasil.status, "sah");
    if (hasil.status === "sah") assert.deepEqual(hasil.isi, { uid: 2, peran: "admin", cabangId: 1 });
  });

  it("token yang diubah ditolak", async () => {
    const { bacaToken, buatToken } = await import("../src/features/auth/token");
    const token = await buatToken({ uid: 2, peran: "admin", cabangId: 1 });
    const [h, , t] = token.split(".");
    const isiPalsu = Buffer.from(JSON.stringify({ uid: 2, peran: "owner", cabangId: null })).toString("base64url");
    assert.equal((await bacaToken(`${h}.${isiPalsu}.${t}`)).status, "tidak-sah");
    assert.equal((await bacaToken(undefined)).status, "tidak-ada");
  });

  it("token lewat 8 jam terbaca sebagai kedaluwarsa", async () => {
    const { SignJWT } = await import("jose");
    const { bacaToken } = await import("../src/features/auth/token");
    const lama = Math.floor(Date.now() / 1000) - 9 * 3600;
    const token = await new SignJWT({ uid: 2, peran: "admin", cabangId: 1 })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(lama)
      .setExpirationTime(lama + 8 * 3600)
      .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
    assert.equal((await bacaToken(token)).status, "kedaluwarsa");
  });
});
