// Tiruan untuk uji integrasi FS. Layanan dan metrik sungguhan tetap dibuat AE dan DS.
import { isoWib, prediksiSelamaLeadTime, saranPesan, tambahHari } from "../src/features/forecasting/hitung";
import type { Jawaban, ModelAi } from "../src/features/forecasting/jawaban-ai";
import { HORIZON, kunci, type Permintaan } from "../src/features/forecasting/permintaan-ai";

export const modelTiruan: ModelAi = {
  versi_model: "tiruan-fs-v1",
  dilatih_pada: new Date().toISOString(),
  horizon_minggu: HORIZON, interval: 0.8,
  metrik: { wape: 20.9, mape: 24.1, wape_baseline: 20.9 },
  catatan: "Tiruan lokal FS dengan metrik contoh.",
};

const bulat = (n: number) => Math.round(n * 100) / 100;
function rataEmpat(deret: number[]) {
  const akhir = deret.slice(-4);
  return akhir.reduce((a, b) => a + b, 0) / (akhir.length || 1);
}

export function prediksiTiruan(badan: Permintaan, hariIni = isoWib(new Date())): Jawaban {
  const hasil: Jawaban = { versi_model: modelTiruan.versi_model, prediksi: [], rekomendasi: [], peringatan: [] };
  const produk = new Map(badan.produk.map((p) => [p.kode, p]));
  const riwayat = new Map<string, Permintaan["riwayat"]>();
  for (const r of badan.riwayat) {
    const deret = riwayat.get(kunci(r)) ?? [];
    deret.push(r);
    riwayat.set(kunci(r), deret);
  }
  for (const stok of badan.stok) {
    const { produk_kode, cabang_kode, jumlah } = stok;
    const p = produk.get(produk_kode);
    if (!p) {
      hasil.peringatan.push(`Produk ${produk_kode} tidak dikenal.`);
      continue;
    }
    const deret = (riwayat.get(kunci(stok)) ?? [])
      .sort((a, b) => a.minggu.localeCompare(b.minggu)).map((r) => r.terjual);
    if (deret.length < 8) hasil.peringatan.push(`Riwayat ${produk_kode} di ${cabang_kode} kurang dari 8 minggu.`);
    const rata = rataEmpat(deret);
    for (let i = 0; i < HORIZON; i++) {
      const laju = rataEmpat(deret);
      // Pendekatan sederhana rentang 80 persen untuk uji tampilan.
      const lebar = 1.28 * Math.sqrt(laju);
      hasil.prediksi.push({
        produk_kode, cabang_kode, minggu: tambahHari(badan.minggu_mulai, 7 * i),
        prediksi: bulat(laju), batas_bawah: bulat(Math.max(0, laju - lebar)), batas_atas: bulat(laju + lebar),
      });
      deret.push(laju);
    }
    const hari = stok.lead_time_hari ?? (/^(ban|velg)$/i.test(p.kategori) ? 5 : 3);
    const aman = Math.max(stok.batas_minimum, Math.ceil(rata));
    const kebutuhan = prediksiSelamaLeadTime(rata, hari);
    const saran = saranPesan(kebutuhan, aman, jumlah);
    const sisa = rata ? Math.floor(((jumlah - aman) * 7) / rata) - hari : jumlah < aman ? 0 : 7 * HORIZON;
    const tanggal = tambahHari(hariIni, Math.max(0, sisa));
    hasil.rekomendasi.push({
      produk_kode, cabang_kode, prediksi_kebutuhan: kebutuhan, saran_jumlah: saran, saran_tanggal: tanggal,
      rata_mingguan: bulat(rata), lead_time_hari: hari, safety_stock: aman,
      penjelasan: `Stok ${jumlah} pcs, kebutuhan ${kebutuhan} pcs selama ${hari} hari, stok aman ${aman} pcs. ` +
        (saran ? `Pesan ${saran} pcs paling lambat ${tanggal}.` : "Belum perlu pesan."),
    });
  }
  return hasil;
}
