import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Joi from "joi";
import { Prisma } from "../src/generated/prisma/client";
import {
  ambilHalaman,
  bacaJson,
  GalatApi,
  keGalatApi,
  responsGalat,
  responsSukses,
  tanganiRute,
  validasi,
} from "../src/lib/api";
import { formatNomor } from "../src/lib/nomor";
import { bolehTerima, dengarEvent, kirimEvent, ruangSesi } from "../src/lib/realtime";
import { apakahRupiahMinus, bacaAngkaRupiah, bulatkanRupiah, formatRupiah, pisahRibuan } from "../src/lib/rupiah";
import { awalHariWIB, tanggalNomorWIB, tanggalWIB } from "../src/lib/waktu";

// Intl memakai spasi biasa di "Rp 850.000" (kita yang menulis "Rp "), titik sebagai pemisah ribuan.
describe("rupiah", () => {
  it("memformat string, number, dan Decimal", () => {
    assert.equal(formatRupiah("850000"), "Rp 850.000");
    assert.equal(formatRupiah(1200000), "Rp 1.200.000");
    assert.equal(formatRupiah(new Prisma.Decimal("98000")), "Rp 98.000");
    assert.equal(formatRupiah(0), "Rp 0");
  });

  it("nilai negatif dan tak sah", () => {
    assert.equal(formatRupiah(-5000), "-Rp 5.000");
    assert.equal(formatRupiah("bukan angka"), "Rp -");
  });

  it("pembulatan terdekat dan ke bawah", () => {
    // Harga karton 100.000 isi 12 = 8.333,33 per pcs.
    const perPcs = new Prisma.Decimal(100000).div(12);
    assert.equal(bulatkanRupiah(perPcs).toString(), "8333");
    assert.equal(bulatkanRupiah(new Prisma.Decimal("8333.5")).toString(), "8334");
    assert.equal(bulatkanRupiah(new Prisma.Decimal("8333.9"), "bawah").toString(), "8333");
  });
});

describe("isian rupiah", () => {
  it("pisahRibuan memberi titik ribuan tanpa awalan Rp", () => {
    assert.equal(pisahRibuan(100000), "100.000");
    assert.equal(pisahRibuan(1500000), "1.500.000");
    assert.equal(pisahRibuan(0), "0");
    assert.equal(pisahRibuan(undefined), "");
    assert.equal(pisahRibuan(Number.NaN), "");
  });

  it("bacaAngkaRupiah membuang selain digit dan membatasi 12 digit", () => {
    assert.equal(bacaAngkaRupiah("100000"), 100000);
    assert.equal(bacaAngkaRupiah("1.500.000"), 1500000);
    assert.equal(bacaAngkaRupiah("Rp 1,500,000"), 1500000);
    assert.equal(bacaAngkaRupiah("0050"), 50);
    assert.equal(bacaAngkaRupiah(""), undefined);
    assert.equal(bacaAngkaRupiah("Rp ."), undefined);
    assert.equal(bacaAngkaRupiah("1234567890123"), 123456789012);
  });

  it("bacaAngkaRupiah membuang pecahan di ujung supaya salinan dari nota tidak menjadi 100 kali lipat", () => {
    assert.equal(bacaAngkaRupiah("Rp 1.500.000,00"), 1500000);
    assert.equal(bacaAngkaRupiah("1.500,5"), 1500);
    assert.equal(bacaAngkaRupiah("Rp1.500.000,-"), 1500000);
    assert.equal(bacaAngkaRupiah("15,"), 15);
    // Koma dengan tiga digit sesudahnya tetap pemisah ribuan gaya Inggris.
    assert.equal(bacaAngkaRupiah("1,500"), 1500);
    assert.equal(bacaAngkaRupiah(",00"), undefined);
  });

  it("apakahRupiahMinus mengenali minus di depan, bukan garis penutup nota", () => {
    for (const teks of ["-", "-5000", "Rp -5.000", "\u22125000"]) assert.equal(apakahRupiahMinus(teks), true, teks);
    for (const teks of ["", "5000", "Rp1.500.000,-", "5-000"]) assert.equal(apakahRupiahMinus(teks), false, teks);
  });

  it("format lalu baca kembali menghasilkan angka yang sama", () => {
    for (const n of [1, 999, 1000, 950000, 999999999999]) assert.equal(bacaAngkaRupiah(pisahRibuan(n)), n);
  });
});

describe("waktu WIB", () => {
  it("tanggal mengikuti WIB, bukan UTC", () => {
    // 17.30 UTC tanggal 5 = 00.30 WIB tanggal 6.
    const t = new Date("2026-12-05T17:30:00Z");
    assert.equal(tanggalWIB(t), "2026-12-06");
    assert.equal(tanggalNomorWIB(t), "261206");
  });

  it("awal hari WIB = 17.00 UTC hari sebelumnya", () => {
    assert.equal(awalHariWIB(new Date("2026-12-06T10:00:00Z")).toISOString(), "2026-12-05T17:00:00.000Z");
    assert.equal(awalHariWIB(new Date("2026-12-05T17:30:00Z")).toISOString(), "2026-12-05T17:00:00.000Z");
  });
});

describe("nomor dokumen", () => {
  it("format JENIS-KODE-YYMMDD-0001 dengan tanggal WIB", () => {
    const t = new Date("2026-12-06T03:00:00Z");
    assert.equal(formatNomor("BM", "BTU", t, 1), "BM-BTU-261206-0001");
    assert.equal(formatNomor("OP", "KRG", t, 42), "OP-KRG-261206-0042");
    assert.equal(formatNomor("TRX", "BTU", new Date("2026-12-05T18:00:00Z"), 12345), "TRX-BTU-261206-12345");
  });
});

describe("format API", () => {
  it("halaman: default, batas maksimal, dan nilai rusak", () => {
    assert.deepEqual(ambilHalaman("http://x/api?"), { halaman: 1, per: 20, lewati: 0 });
    assert.deepEqual(ambilHalaman("http://x/api?halaman=3&per=50"), { halaman: 3, per: 50, lewati: 100 });
    assert.deepEqual(ambilHalaman("http://x/api?halaman=-1&per=500"), { halaman: 1, per: 100, lewati: 0 });
    assert.deepEqual(ambilHalaman("http://x/api?halaman=abc&per=0"), { halaman: 1, per: 20, lewati: 0 });
    assert.deepEqual(ambilHalaman("http://x/api?halaman=2.5&per=10.5"), { halaman: 1, per: 20, lewati: 0 });
    assert.deepEqual(ambilHalaman("http://x/api?halaman=2&per="), { halaman: 2, per: 20, lewati: 20 });
  });

  it("validasi Joi: pesan Bahasa Indonesia per field", () => {
    const skema = Joi.object({
      jumlah: Joi.number().integer().greater(0).required().label("Jumlah"),
      nama: Joi.string().max(5).required().label("Nama"),
    });
    assert.deepEqual(validasi(skema, { jumlah: "3", nama: "Ban" }), { jumlah: 3, nama: "Ban" });
    const g = keGalatApi(captureError(() => validasi(skema, { jumlah: 0, nama: "terlalu panjang" })));
    assert.equal(g.status, 422);
    assert.equal(g.kode, "VALIDASI");
    assert.deepEqual(g.detail, { jumlah: "Jumlah harus lebih dari 0", nama: "Nama maksimal 5 karakter" });
  });

  it("memetakan galat Prisma, galat Andrew, dan galat tak terduga", () => {
    assert.equal(keGalatApi({ code: "P2002" }).status, 409);
    const akses = new Error("Kamu tidak punya hak");
    akses.name = "GalatAksesCabang";
    assert.equal(keGalatApi(akses).status, 403);
    const stok = new Error("Stok kurang");
    stok.name = "GalatStok";
    assert.equal(keGalatApi(stok).status, 422);
    assert.equal(keGalatApi(stok).message, "Stok kurang");
    assert.equal(keGalatApi(akses).message, "Kamu tidak punya hak");
    assert.equal(keGalatApi({ code: "P2025" }).status, 500);
    assert.equal(keGalatApi(null).status, 500);
    assert.equal(keGalatApi("teks").status, 500);
    const lain = keGalatApi(new Error("rahasia internal"));
    assert.equal(lain.status, 500);
    assert.ok(!lain.message.includes("rahasia"));
  });

  it("bentuk respons sukses dan galat", async () => {
    const ok = responsSukses({ id: 1 }, { halaman: 1, per: 20, total: 1 }, 201);
    assert.equal(ok.status, 201);
    assert.equal(ok.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await ok.json(), { data: { id: 1 }, meta: { halaman: 1, per: 20, total: 1 } });
    const gagal = responsGalat(new GalatApi(404, "TIDAK_DITEMUKAN", "Produk tidak ditemukan."));
    assert.deepEqual(await gagal.json(), { error: { kode: "TIDAK_DITEMUKAN", pesan: "Produk tidak ditemukan." } });
  });

  it("tanganiRute: JSON rusak menjadi 400 FORMAT", async () => {
    const rute = tanganiRute(async (req: Request) => responsSukses(await bacaJson(req)));
    const res = await rute(new Request("http://x/api/v1/uji", { method: "POST", body: "{rusak" }), {});
    assert.equal(res.status, 400);
    assert.equal(((await res.json()) as { error: { kode: string } }).error.kode, "FORMAT");
  });
});

describe("ruang realtime", () => {
  const owner = ruangSesi({ uid: 1, peran: "owner", cabangId: null });
  const adminBatu = ruangSesi({ uid: 2, peran: "admin", cabangId: 1 });
  const adminKaranglo = ruangSesi({ uid: 3, peran: "admin", cabangId: 2 });

  it("owner tidak ikut ruang cabang, admin hanya cabangnya", () => {
    assert.ok(bolehTerima(["owner"], owner));
    assert.ok(!bolehTerima(["owner"], adminBatu));
    assert.ok(bolehTerima(["cabang:1", "owner"], adminBatu));
    assert.ok(!bolehTerima(["cabang:1"], adminKaranglo));
    assert.ok(bolehTerima(["pengguna:3"], adminKaranglo));
    assert.ok(bolehTerima(["semua"], adminKaranglo));
  });

  it("kirimEvent sampai ke pendengar dengan waktu server", () => {
    const diterima: unknown[] = [];
    const berhenti = dengarEvent((e) => diterima.push(e));
    kirimEvent(["owner"], "tinjauan:baru", { id: 7, jenis: "diskon", ringkasan: "Diskon Rp 50.000" });
    berhenti();
    kirimEvent(["owner"], "tinjauan:baru", { id: 8, jenis: "void", ringkasan: "tidak terkirim" });
    assert.equal(diterima.length, 1);
    const e = diterima[0] as { ruang: string[]; nama: string; waktuServer: string };
    assert.deepEqual(e.ruang, ["owner"]);
    assert.equal(e.nama, "tinjauan:baru");
    assert.ok(!Number.isNaN(Date.parse(e.waktuServer)));
  });
});

function captureError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error("Seharusnya melempar galat");
}
