import assert from "node:assert/strict";
import { it } from "node:test";
import { modelTiruan, prediksiTiruan } from "../scripts/prediksi-tiruan";
import { bolehKelolaForecasting } from "../src/features/auth/peran";
import { bacaKesehatan, bacaModel, bacaPrediksi, GalatPrediksi, pesanDitolak } from "../src/features/forecasting/jawaban-ai";
import { isiRiwayat, kunci, mingguWib, type Permintaan } from "../src/features/forecasting/permintaan-ai";

const kode = { produk_kode: "BAN-001", cabang_kode: "BTU" };
const versi = modelTiruan.versi_model;
const badan: Permintaan = {
  minggu_mulai: "2026-12-14", horizon_minggu: 12,
  produk: [{ kode: kode.produk_kode, kategori: "Ban", ukuran: null, merek: null }],
  riwayat: [2, 4, 6, 8].map((terjual, i) => ({ ...kode, minggu: ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"][i], terjual })),
  stok: [{ ...kode, jumlah: 2, batas_minimum: 3, lead_time_hari: null }],
};

it("Senin mulai tepat pukul 00.00 WIB dan 52 minggu penuh melewati tahun baru", () => {
  assert.equal(mingguWib(new Date("2027-01-03T16:59:59.999Z")).mulai, "2026-12-28");
  const { mulai, lampau } = mingguWib(new Date("2027-01-03T17:00:00Z"));
  assert.equal(mulai, "2027-01-04");
  assert.equal(lampau.length, 52);
  assert.equal(lampau[0], "2026-01-05");
  assert.equal(lampau[51], "2026-12-28");
});

it("minggu kosong bernilai nol dan penjualan cabang lain tidak tercampur", () => {
  const ids = new Map([[kunci(kode), { produkId: 2, cabangId: 1 }]]);
  const { lampau } = mingguWib(new Date("2026-12-15"));
  const data = isiRiwayat([kode], ids, lampau, [
    { produkId: 2, cabangId: 1, pekan: 51, terjual: 6 },
    { produkId: 2, cabangId: 2, pekan: 50, terjual: 1 },
  ]);
  assert.equal(data.length, 52);
  assert.deepEqual(data.slice(-3).map((r) => r.terjual), [0, 0, 6]);
});

it("hanya owner boleh meminta pembaruan manual", () => {
  assert.equal(bolehKelolaForecasting({ peran: "admin" }), false);
  assert.equal(bolehKelolaForecasting({ peran: "owner" }), true);
});

it("kesehatan, versi, interval dan metrik harus konsisten", () => {
  assert.equal(bacaKesehatan({ status: "ok", versi_model: versi }), versi);
  assert.throws(() => bacaKesehatan({ status: "mati", versi_model: versi }), GalatPrediksi);
  assert.deepEqual(bacaModel(modelTiruan, versi), modelTiruan);
  for (const ubah of [{ versi_model: "lain" }, { interval: 0.9 }, { horizon_minggu: 4 }, { metrik: {} },
    { dilatih_pada: "2026-02-30T12:00:00Z" }]) {
    assert.throws(() => bacaModel({ ...modelTiruan, ...ubah }, versi), GalatPrediksi);
  }
});

it("tiruan memakai rata-rata bergerak, lead time bawaan dan peringatan riwayat pendek", () => {
  const hasil = bacaPrediksi(prediksiTiruan(badan), versi, badan);
  assert.deepEqual(hasil.prediksi.slice(0, 2).map((r) => r.prediksi), [5, 5.75]);
  assert.equal(hasil.rekomendasi[0].lead_time_hari, 5);
  assert.equal(hasil.rekomendasi[0].saran_jumlah, 7);
  assert.equal(hasil.peringatan.length, 1);
  assert.equal(hasil.jumlahKodeDilewati, 0);
});

it("tolak utuh bila versi, tanggal, jumlah, rentang, panjang atau kelengkapan salah", () => {
  const asli = prediksiTiruan(badan);
  for (const ubah of [
    { versi_model: "lain" }, { prediksi: asli.prediksi.slice(1) },
    { prediksi: asli.prediksi.map(() => asli.prediksi[0]) },
    { rekomendasi: [] }, { rekomendasi: [...asli.rekomendasi, ...asli.rekomendasi] },
    { peringatan: [3] },
  ]) assert.throws(() => bacaPrediksi({ ...asli, ...ubah }, versi, badan), GalatPrediksi);
  for (const ubah of [{ minggu: "2026-12-15" }, { minggu: "2027-06-07" }, { prediksi: "5" },
    { prediksi: 4.234 }, { batas_atas: 1 }, { batas_bawah: -1 }]) {
    const data = structuredClone(asli);
    Object.assign(data.prediksi[0], ubah);
    assert.throws(() => bacaPrediksi(data, versi, badan), GalatPrediksi);
  }
  for (const ubah of [{ saran_jumlah: 0.1 }, { penjelasan: "a".repeat(301) }, { saran_tanggal: "2027-02-29" }]) {
    const data = structuredClone(asli);
    Object.assign(data.rekomendasi[0], ubah);
    assert.throws(() => bacaPrediksi(data, versi, badan), GalatPrediksi);
  }
  asli.rekomendasi[0].penjelasan = "";
  assert.equal(bacaPrediksi(asli, versi, badan).rekomendasi[0].penjelasan, "");
});

it("kode asing dilewati dan dicatat, pasangan hilang tanpa peringatan ditolak", () => {
  const data = prediksiTiruan(badan);
  data.peringatan = [];
  data.prediksi.push({ ...data.prediksi[0], cabang_kode: "XYZ" });
  data.rekomendasi.push({ ...data.rekomendasi[0], produk_kode: "LAIN" });
  const hasil = bacaPrediksi(data, versi, badan);
  assert.equal(hasil.prediksi.length, 12);
  assert.equal(hasil.rekomendasi.length, 1);
  assert.equal(hasil.peringatan.length, 2);
  assert.equal(hasil.jumlahKodeDilewati, 2);
  const dua = { ...badan, stok: [...badan.stok, { ...badan.stok[0], produk_kode: "BARU" }] };
  assert.throws(() => bacaPrediksi(data, versi, dua), GalatPrediksi);
  data.peringatan.push("Riwayat BAN-001 di BTU kurang dari 8 minggu.");
  assert.throws(() => bacaPrediksi(data, versi, dua), GalatPrediksi);
  data.peringatan.push("Produk BARU tidak dikenal.");
  assert.equal(bacaPrediksi(data, versi, dua).rekomendasi.length, 1);
});

it("kode dengan spasi, garis miring dan titik dikenali utuh dan dihitung sekali", () => {
  const data = prediksiTiruan(badan);
  const stok = [...badan.stok];
  for (const produk_kode of ["OLI 10W/40", "185/65.R15"]) {
    stok.push({ ...badan.stok[0], produk_kode }, { ...badan.stok[0], produk_kode, cabang_kode: "KRG" });
    data.peringatan.push(`Produk ${produk_kode} tidak dikenal.`);
  }
  const hasil = bacaPrediksi(data, versi, { ...badan, stok });
  assert.equal(hasil.jumlahKodeDilewati, 2);
  assert.equal(hasil.rekomendasi.length, 1);
  data.peringatan.pop();
  assert.throws(() => bacaPrediksi(data, versi, { ...badan, stok }), GalatPrediksi);
});

it("kolom tambahan di ketiga jawaban dibuang tanpa mengubah validasi dua desimal", () => {
  assert.equal(bacaKesehatan({ status: "ok", versi_model: versi, durasi: 2 }), versi);
  const model = { ...modelTiruan, durasi: 4, metrik: { ...modelTiruan.metrik, mae: 2 } };
  assert.deepEqual(bacaModel(model, versi), modelTiruan);
  const asli = prediksiTiruan(badan);
  const data = {
    ...asli, durasi: 2,
    prediksi: asli.prediksi.map((p) => ({ ...p, skor: 0.321 })),
    rekomendasi: asli.rekomendasi.map((r) => ({ ...r, metode: "uji" })),
  };
  assert.deepEqual(bacaPrediksi(data, versi, badan), { ...asli, jumlahKodeDilewati: 0 });
  data.prediksi[0].prediksi = 1.234;
  assert.throws(() => bacaPrediksi(data, versi, badan), GalatPrediksi);
});

for (const [produk_kode, sebagian] of [
  ["BAN-1", "BAN-10"],
  ["OLI 10W/40", "OLI 10W/400"],
  ["185/65.R15", "185/65XR15"],
]) {
  it(`peringatan untuk ${produk_kode} harus menyebut kode utuh dan harfiah`, () => {
    const permintaan = { ...badan, stok: [...badan.stok, { ...badan.stok[0], produk_kode }] };
    const data = prediksiTiruan(badan);
    data.peringatan = [`Produk (${produk_kode}) tidak dikenal.`];
    assert.equal(bacaPrediksi(data, versi, permintaan).jumlahKodeDilewati, 1);
    for (const lain of [sebagian, `É${produk_kode}`, `${produk_kode}-A`, `A_${produk_kode}`]) {
      data.peringatan = [`Produk ${lain} tidak dikenal.`];
      assert.throws(() => bacaPrediksi(data, versi, permintaan), GalatPrediksi);
    }
  });
}

it("jawaban 422 belum_ada_penjualan menyebut alasannya, kode lain dan teks layanan tidak diteruskan", () => {
  const galat = (kode: unknown, pesan = "teks bebas dari layanan") => ({ galat: { kode, pesan } });
  const alasan = "Layanan AI menolak data prediksi. Alasan: Belum ada penjualan yang tercatat.";
  assert.equal(pesanDitolak(galat("belum_ada_penjualan")), alasan);
  assert.equal(pesanDitolak(galat("riwayat_kosong")), alasan);
  for (const badan of [galat("stok_ganda"), galat("toString"), galat(1), { galat: null }, null, "bukan json"]) {
    assert.equal(pesanDitolak(badan), "Layanan AI menolak data prediksi.");
  }
});

it("penjelasan_sumber opsional: gemini dan templat diterima, nilai lain ditolak", () => {
  const asli = prediksiTiruan(badan);
  assert.equal(bacaPrediksi(asli, versi, badan).rekomendasi[0].penjelasan_sumber, undefined);
  for (const sumber of ["gemini", "templat"] as const) {
    const data = structuredClone(asli);
    data.rekomendasi[0].penjelasan_sumber = sumber;
    assert.equal(bacaPrediksi(data, versi, badan).rekomendasi[0].penjelasan_sumber, sumber);
  }
  for (const sumber of ["ai", "", 1, null]) {
    const data = structuredClone(asli);
    Object.assign(data.rekomendasi[0], { penjelasan_sumber: sumber });
    assert.throws(() => bacaPrediksi(data, versi, badan), GalatPrediksi);
  }
});
