/**
 * Hitungan murni dashboard forecasting (tanpa database). Dites di tests/forecasting.test.ts.
 * Model dan angkanya dari tim DS dan AE. Di sini hanya aturan tampilan: prioritas, perkiraan habis, dan deret grafik.
 */

const HARI_MS = 24 * 60 * 60 * 1000;
const WIB_MS = 7 * 60 * 60 * 1000;

export type Prioritas = "tinggi" | "sedang" | "rendah";
export const LABEL_PRIORITAS: Record<Prioritas, string> = { tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };
const URUT_PRIORITAS: Record<Prioritas, number> = { tinggi: 0, sedang: 1, rendah: 2 };

/** Tanggal WIB berbentuk YYYY-MM-DD. */
export function isoWib(d: Date): string {
  return new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
}

/** Kolom DATE dari Prisma datang sebagai tengah malam UTC tanggal itu. */
export function isoTanggal(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function tambahHari(iso: string, hari: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + hari * HARI_MS).toISOString().slice(0, 10);
}

export function selisihHari(dari: string, sampai: string): number {
  return Math.round((Date.parse(`${sampai}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / HARI_MS);
}

/** Senin pada minggu yang memuat tanggal ISO ini. */
export function seninDari(iso: string): string {
  const hari = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 Minggu, 1 Senin
  return tambahHari(iso, -((hari + 6) % 7));
}

/**
 * Prioritas rekomendasi:
 * - rendah kalau saran pesan 0 (belum perlu) atau batas pesan masih lebih dari 7 hari lagi;
 * - tinggi kalau batas pesan hari ini atau sudah lewat;
 * - sedang kalau batas pesan 1 sampai 7 hari lagi.
 */
export function prioritas(saranJumlah: number, saranTanggal: string, hariIni: string): Prioritas {
  if (saranJumlah <= 0) return "rendah";
  const sisa = selisihHari(hariIni, saranTanggal);
  if (sisa <= 0) return "tinggi";
  if (sisa <= 7) return "sedang";
  return "rendah";
}

export function urutPrioritas<T extends { prioritas: Prioritas; saranTanggal: string }>(baris: T[]): T[] {
  return [...baris].sort(
    (a, b) => URUT_PRIORITAS[a.prioritas] - URUT_PRIORITAS[b.prioritas] || a.saranTanggal.localeCompare(b.saranTanggal),
  );
}

/**
 * Perkiraan tanggal stok habis dengan laju prediksi minggu ini. null kalau prediksinya 0 (tidak akan habis
 * dalam horizon) atau belum ada. Stok 0 berarti habis hari ini.
 */
export function perkiraanHabis(stok: number, prediksiPerMinggu: number | null, hariIni: string): string | null {
  if (stok <= 0) return hariIni;
  if (!prediksiPerMinggu || prediksiPerMinggu <= 0) return null;
  return tambahHari(hariIni, Math.floor(stok / (prediksiPerMinggu / 7)));
}

/** Persen WAPE model lebih baik dari baseline rata-rata bergerak, dibulatkan. null kalau data kurang. */
export function persenLebihBaik(wape: number | null, baseline: number | null): number | null {
  if (wape === null || baseline === null || baseline <= 0) return null;
  return Math.round(((baseline - wape) / baseline) * 100);
}

/** Prediksi selama lead time dari laju mingguan, dibulatkan ke atas (lebih aman kelebihan satu daripada kurang). */
export function prediksiSelamaLeadTime(prediksiPerMinggu: number, leadTimeHari: number): number {
  return Math.ceil((prediksiPerMinggu / 7) * leadTimeHari);
}

/** Saran pesan = prediksi selama lead time + safety stock - stok sekarang, tidak kurang dari 0. */
export function saranPesan(prediksiLeadTime: number, safetyStock: number, stok: number): number {
  return Math.max(0, prediksiLeadTime + safetyStock - stok);
}

export type TitikDeret = {
  minggu: string;
  aktual: number | null;
  prediksi: number | null;
  bawah: number | null;
  atas: number | null;
};

type BarisPrediksi = {
  minggu: string;
  aktual: number | null;
  prediksi: number | null;
  bawah: number | null;
  atas: number | null;
};

/**
 * Gabungkan deret beberapa cabang menjadi satu deret per minggu (pilihan "Semua cabang").
 * Rentang 80 persen dijumlahkan juga; ini perkiraan kasar karena rentang gabungan sebenarnya lebih sempit.
 */
export function gabungDeret(baris: BarisPrediksi[]): TitikDeret[] {
  const per = new Map<string, TitikDeret>();
  const tambah = (a: number | null, b: number | null) => (b === null ? a : (a ?? 0) + b);
  for (const b of baris) {
    const t = per.get(b.minggu) ?? { minggu: b.minggu, aktual: null, prediksi: null, bawah: null, atas: null };
    t.aktual = tambah(t.aktual, b.aktual);
    t.prediksi = tambah(t.prediksi, b.prediksi);
    t.bawah = tambah(t.bawah, b.bawah);
    t.atas = tambah(t.atas, b.atas);
    per.set(b.minggu, t);
  }
  return [...per.values()].sort((a, b) => a.minggu.localeCompare(b.minggu));
}

/** Rentang minggu berurutan yang ditandai musim libur, untuk arsiran grafik. */
export function rentangMusim(
  mingguTertanda: { minggu: string; keterangan: string | null }[],
): { mulai: string; akhir: string; keterangan: string }[] {
  const urut = [...mingguTertanda].sort((a, b) => a.minggu.localeCompare(b.minggu));
  const hasil: { mulai: string; akhir: string; keterangan: string[] }[] = [];
  for (const m of urut) {
    const akhir = hasil[hasil.length - 1];
    if (akhir && selisihHari(akhir.akhir, m.minggu) === 7) {
      akhir.akhir = m.minggu;
      if (m.keterangan && !akhir.keterangan.includes(m.keterangan)) akhir.keterangan.push(m.keterangan);
    } else if (!akhir || akhir.akhir !== m.minggu) {
      hasil.push({ mulai: m.minggu, akhir: m.minggu, keterangan: m.keterangan ? [m.keterangan] : [] });
    }
  }
  return hasil.map((r) => ({ ...r, keterangan: r.keterangan.join(", ") || "Musim libur" }));
}
