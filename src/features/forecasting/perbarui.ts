import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { bacaPrediksi, GalatPrediksi, type Jawaban, type ModelAi } from "./jawaban-ai";
import { kunci, susunPermintaan, type Permintaan } from "./permintaan-ai";

type Sumber = Awaited<ReturnType<typeof susunPermintaan>>;
type Layanan = (badan: Permintaan) => Promise<{ model: ModelAi; jawaban: unknown }>;

// GET_LOCK melekat pada koneksi. Pertahankan koneksi tersendiri sampai transaksi tulis selesai,
// tanpa menahan transaksi atau kunci baris stok selama menunggu layanan.
async function denganKunci<T>(url: string, kerja: () => Promise<T>) {
  const alamat = new URL(url);
  alamat.searchParams.set("connectionLimit", "1");
  const adapter = await new PrismaMariaDb(alamat.toString()).connect();
  try {
    const koneksi = await adapter.underlyingDriver().getConnection();
    try {
      const nama = "bejostock:forecasting";
      const [hasil] = await koneksi.query("SELECT GET_LOCK(?, 0) AS dapat", [nama]);
      if (Number(hasil.dapat) !== 1) throw new GalatPrediksi("Prediksi sedang diperbarui. Tunggu sampai selesai.", 409);
      try {
        return await kerja();
      } finally {
        await koneksi.query("SELECT RELEASE_LOCK(?)", [nama]);
      }
    } finally {
      koneksi.release();
    }
  } finally {
    await adapter.dispose();
  }
}

async function simpan(tx: Prisma.TransactionClient, sumber: Sumber, model: ModelAi, hasil: Jawaban) {
  const { badan, ids } = sumber;
  const versi = model.versi_model;
  const { id: modelId } = await tx.modelForecast.upsert({
    where: { versi }, update: {},
    create: {
      versi, dilatihPada: new Date(model.dilatih_pada), contoh: false, catatan: model.catatan,
      horizonMinggu: model.horizon_minggu, wape: model.metrik.wape, mape: model.metrik.mape,
      wapeBaseline: model.metrik.wape_baseline,
    },
  });

  // Hanya prediksi mingguan yang unik per versi. Status rekomendasi lama tetap tersimpan.
  await tx.prediksiMingguan.deleteMany({ where: { modelId } });
  const diterima = new Set(hasil.rekomendasi.map(kunci));
  await tx.prediksiMingguan.createMany({
    data: badan.riwayat.filter((r) => diterima.has(kunci(r))).map((r) => ({
      modelId, ...ids.get(kunci(r))!, minggu: new Date(r.minggu), aktual: r.terjual,
    })),
  });
  await tx.prediksiMingguan.createMany({
    data: hasil.prediksi.map((p) => ({
      modelId, ...ids.get(kunci(p))!, minggu: new Date(p.minggu), prediksi: p.prediksi,
      batasBawah: p.batas_bawah, batasAtas: p.batas_atas,
    })),
  });
  // Semua baris dalam satu pembaruan berbagi waktu yang sama, berbeda dari set sebelumnya.
  const sebelumnya = await tx.rekomendasiRestock.findFirst({
    where: { modelId }, orderBy: { dibuat: "desc" }, select: { dibuat: true },
  });
  const dibuat = new Date(Math.max(Date.now(), (sebelumnya?.dibuat.getTime() ?? 0) + 1));
  await tx.rekomendasiRestock.createMany({
    data: hasil.rekomendasi.map((r) => ({
      modelId, ...ids.get(kunci(r))!, dibuat, status: "baru" as const,
      prediksiKebutuhan: r.prediksi_kebutuhan, saranJumlah: r.saran_jumlah,
      saranTanggal: new Date(r.saran_tanggal), rataMingguan: r.rata_mingguan,
      leadTimeHari: r.lead_time_hari, safetyStock: r.safety_stock, penjelasanAi: r.penjelasan,
      penjelasanSumber: r.penjelasan_sumber ?? null,
    })),
  });
}

export async function perbaruiPrediksi(db: PrismaClient, url: string, layanan: Layanan) {
  return denganKunci(url, async () => {
    const sumber = await db.$transaction((tx) => susunPermintaan(tx, new Date()), { timeout: 30_000 });
    if (!sumber.badan.stok.length) throw new GalatPrediksi("Belum ada produk aktif dengan stok cabang.", 422);
    const { model, jawaban } = await layanan(sumber.badan);
    const hasil = bacaPrediksi(jawaban, model.versi_model, sumber.badan);
    for (const pesan of hasil.peringatan) console.warn("Peringatan layanan AI", pesan);
    await db.$transaction((tx) => simpan(tx, sumber, model, hasil), { timeout: 60_000 });
    return { versi: model.versi_model, peringatan: hasil.peringatan.length, jumlahKodeDilewati: hasil.jumlahKodeDilewati };
  });
}
