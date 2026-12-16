import "server-only";
import type { StatusRekomendasi } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  gabungDeret,
  isoTanggal,
  isoWib,
  perkiraanHabis,
  persenLebihBaik,
  prioritas,
  rentangMusim,
  seninDari,
  tambahHari,
  urutPrioritas,
  type Prioritas,
  type TitikDeret,
} from "./hitung";

/** Hasil model dianggap basi kalau tidak diperbarui lebih dari 8 hari (job berjalan tiap Senin). */
export const BATAS_BASI_HARI = 8;
export const PILIHAN_RENTANG = [4, 8, 12] as const;
export type Rentang = (typeof PILIHAN_RENTANG)[number];

export type SaringanForecast = { produkId: number | null; cabangId: number | null; rentang: Rentang };

export type BarisRekomendasi = {
  id: number;
  produkId: number;
  nama: string;
  kategori: string;
  ukuran: string | null;
  cabangId: number;
  namaCabang: string;
  stok: number;
  batas: number;
  prediksiKebutuhan: number;
  prediksi4: number[];
  saranJumlah: number;
  saranTanggal: string;
  perkiraanHabis: string | null;
  prioritas: Prioritas;
  status: StatusRekomendasi;
  dibuat: string;
  rataMingguan: number | null;
  leadTimeHari: number | null;
  safetyStock: number | null;
  penjelasanAi: string | null;
};

export type DataForecast =
  | { siap: false; cabang: { id: number; nama: string }[] }
  | {
      siap: true;
      hariIni: string;
      model: {
        versi: string;
        dilatihPada: string;
        diperbarui: string;
        wape: number | null;
        mape: number | null;
        lebihBaik: number | null;
        contoh: boolean;
        catatan: string | null;
        basi: boolean;
      };
      cabang: { id: number; nama: string }[];
      produkPilihan: { id: number; nama: string }[];
      produkTerpilih: { id: number; nama: string } | null;
      deret: TitikDeret[];
      musim: { mulai: string; akhir: string; keterangan: string }[];
      rekomendasi: BarisRekomendasi[];
      ringkas: {
        perluRestock: number;
        prioritasTinggi: number;
        habisTerdekat: { tanggal: string; nama: string; namaCabang: string; stok: number } | null;
      };
    };

const angkaAtauNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function ambilForecasting(s: SaringanForecast): Promise<DataForecast> {
  const cabang = await db.cabang.findMany({ orderBy: { id: "asc" }, select: { id: true, nama: true } });
  // Model bisa dilatih jauh sebelum digunakan, termasuk sebelum tanggal seed.
  const terakhir = await db.rekomendasiRestock.findFirst({
    where: { modelId: { not: null } }, orderBy: { id: "desc" }, select: { dibuat: true, model: true },
  });
  const model = terakhir?.model ?? await db.modelForecast.findFirst({ orderBy: { id: "desc" } });
  if (!model) return { siap: false, cabang };

  const diperbarui = terakhir?.dibuat ?? model.dibuat;
  const hariIni = isoWib(new Date());
  const seninIni = seninDari(hariIni);
  const awalGrafik = tambahHari(seninIni, -7 * s.rentang);
  const akhirGrafik = tambahHari(seninIni, 7 * (s.rentang - 1));

  const [rekRaw, mingguDepan, produkAda] = await Promise.all([
    db.rekomendasiRestock.findMany({
      where: { modelId: model.id, ...(s.cabangId ? { cabangId: s.cabangId } : {}) },
      include: {
        produk: { select: { nama: true, ukuran: true, kategori: { select: { nama: true } } } },
        cabang: { select: { nama: true } },
      },
    }),
    // Prediksi 4 minggu mulai minggu ini, untuk kolom rincian dan perkiraan habis.
    db.prediksiMingguan.findMany({
      where: {
        modelId: model.id,
        minggu: { gte: new Date(`${seninIni}T00:00:00Z`), lt: new Date(`${tambahHari(seninIni, 28)}T00:00:00Z`) },
      },
      orderBy: { minggu: "asc" },
      select: { produkId: true, cabangId: true, minggu: true, prediksi: true },
    }),
    db.prediksiMingguan.groupBy({ by: ["produkId"], where: { modelId: model.id } }),
  ]);

  const stokCabang = await db.stokCabang.findMany({
    where: { OR: rekRaw.map((r) => ({ produkId: r.produkId, cabangId: r.cabangId })) },
    select: { produkId: true, cabangId: true, jumlah: true, batasMinimum: true },
  });

  const rekomendasi = urutPrioritas(
    rekRaw.map((r): BarisRekomendasi => {
      const sc = stokCabang.find((x) => x.produkId === r.produkId && x.cabangId === r.cabangId);
      const stok = sc?.jumlah ?? 0;
      const prediksi4 = mingguDepan
        .filter((m) => m.produkId === r.produkId && m.cabangId === r.cabangId)
        .map((m) => Math.round(Number(m.prediksi ?? 0)));
      const saranTanggal = isoTanggal(r.saranTanggal);
      return {
        id: r.id,
        produkId: r.produkId,
        nama: r.produk.nama,
        kategori: r.produk.kategori.nama,
        ukuran: r.produk.ukuran,
        cabangId: r.cabangId,
        namaCabang: r.cabang.nama,
        stok,
        batas: sc?.batasMinimum ?? 0,
        prediksiKebutuhan: r.prediksiKebutuhan,
        prediksi4,
        saranJumlah: r.saranJumlah,
        saranTanggal,
        perkiraanHabis: perkiraanHabis(stok, prediksi4[0] ?? null, hariIni),
        // Rekomendasi yang sudah dipesan atau diabaikan tidak lagi mendesak.
        prioritas: r.status === "dipesan" || r.status === "diabaikan" ? "rendah" : prioritas(r.saranJumlah, saranTanggal, hariIni),
        status: r.status,
        dibuat: r.dibuat.toISOString(),
        rataMingguan: angkaAtauNull(r.rataMingguan),
        leadTimeHari: r.leadTimeHari,
        safetyStock: r.safetyStock,
        penjelasanAi: r.penjelasanAi,
      };
    }),
  );

  const produkPilihan = (
    await db.produk.findMany({
      where: { id: { in: produkAda.map((p) => p.produkId) } },
      orderBy: { nama: "asc" },
      select: { id: true, nama: true },
    })
  );
  const produkTerpilih =
    produkPilihan.find((p) => p.id === s.produkId) ??
    produkPilihan.find((p) => p.id === rekomendasi[0]?.produkId) ??
    produkPilihan[0] ??
    null;

  const [deretRaw, kalender] = await Promise.all([
    produkTerpilih
      ? db.prediksiMingguan.findMany({
          where: {
            modelId: model.id,
            produkId: produkTerpilih.id,
            ...(s.cabangId ? { cabangId: s.cabangId } : {}),
            minggu: { gte: new Date(`${awalGrafik}T00:00:00Z`), lte: new Date(`${akhirGrafik}T00:00:00Z`) },
          },
          select: { minggu: true, aktual: true, prediksi: true, batasBawah: true, batasAtas: true },
        })
      : Promise.resolve([]),
    db.kalender.findMany({
      where: {
        tanggal: { gte: new Date(`${awalGrafik}T00:00:00Z`), lte: new Date(`${tambahHari(akhirGrafik, 6)}T00:00:00Z`) },
        OR: [{ liburNasional: true }, { liburSekolah: true }, { menjelangLibur: true }],
      },
      select: { tanggal: true, keterangan: true },
    }),
  ]);

  const aktif = rekomendasi.filter((r) => r.saranJumlah > 0 && (r.status === "baru" || r.status === "diketahui"));
  const habis = rekomendasi
    .filter((r) => r.perkiraanHabis !== null)
    .sort((a, b) => a.perkiraanHabis!.localeCompare(b.perkiraanHabis!) || a.stok - b.stok)[0];
  const dilatihPada = model.dilatihPada.toISOString();
  const mingguLibur = new Map<string, string | null>();
  for (const k of kalender) {
    const senin = seninDari(isoTanggal(k.tanggal));
    if (!mingguLibur.get(senin)) mingguLibur.set(senin, k.keterangan);
  }

  return {
    siap: true,
    hariIni,
    model: {
      versi: model.versi,
      dilatihPada,
      diperbarui: diperbarui.toISOString(),
      wape: angkaAtauNull(model.wape),
      mape: angkaAtauNull(model.mape),
      lebihBaik: persenLebihBaik(angkaAtauNull(model.wape), angkaAtauNull(model.wapeBaseline)),
      contoh: model.contoh,
      catatan: model.catatan,
      basi: Date.now() - diperbarui.getTime() > BATAS_BASI_HARI * 24 * 60 * 60 * 1000,
    },
    cabang,
    produkPilihan,
    produkTerpilih,
    deret: gabungDeret(
      deretRaw.map((d) => ({
        minggu: isoTanggal(d.minggu),
        aktual: d.aktual,
        prediksi: angkaAtauNull(d.prediksi),
        bawah: angkaAtauNull(d.batasBawah),
        atas: angkaAtauNull(d.batasAtas),
      })),
    ),
    musim: rentangMusim([...mingguLibur].map(([minggu, keterangan]) => ({ minggu, keterangan }))),
    rekomendasi,
    ringkas: {
      perluRestock: aktif.length,
      prioritasTinggi: aktif.filter((r) => r.prioritas === "tinggi").length,
      habisTerdekat: habis
        ? { tanggal: habis.perkiraanHabis!, nama: habis.nama, namaCabang: habis.namaCabang, stok: habis.stok }
        : null,
    },
  };
}
