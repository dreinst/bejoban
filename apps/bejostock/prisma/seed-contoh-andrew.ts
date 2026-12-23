// Seed DATA CONTOH untuk fitur Andrew: stok lintas cabang (batch FIFO, riwayat mutasi) dan forecasting.
// Semua produk, angka penjualan, dan hasil model di sini FIKTIF, bukan data toko dan bukan hasil model DS dan AE.
// Model contoh ditandai `contoh = true` sehingga halaman Forecasting menampilkan label "Data contoh".
// Dipanggil dari prisma/seed.ts. Aman dijalankan ulang: bagian yang sudah ada dilewati.
import type { PrismaClient } from "../src/generated/prisma/client";
import { isoWib, seninDari, tambahHari } from "../src/features/forecasting/hitung";
import { kurangiStokFifo, tambahStokBatch, type Pelaku } from "../src/features/stok/mutasi";

const NOMOR_BM = "BM-CONTOH-002";
const VERSI_MODEL = "contoh-seed";

const produkTambahan = [
  { kode: "BAN-004", nama: "Ban Contoh D 175/65 R14", kategoriId: 1, merek: "Merek Contoh A", ukuran: "175/65 R14", harga: 720000 },
  { kode: "BAN-005", nama: "Ban Contoh E 185/55 R16", kategoriId: 1, merek: "Merek Contoh B", ukuran: "185/55 R16", harga: 990000 },
  { kode: "OLI-002", nama: "Oli Contoh 4L", kategoriId: 3, merek: "Merek Contoh E", ukuran: "4 liter", harga: 365000 },
  { kode: "VAR-001", nama: "Pentil Contoh Chrome", kategoriId: 4, merek: "Merek Contoh F", ukuran: "Isi 4", harga: 40000 },
];

// Barang masuk kedua: [kode, cabang 1, cabang 2, harga jual baru]. Harga BAN-001 dan BAN-002 naik untuk contoh FIFO.
const masukKedua: [string, number, number, number | null][] = [
  ["BAN-001", 10, 0, 900000],
  ["BAN-002", 0, 8, 920000],
  ["BAN-004", 4, 3, null],
  ["BAN-005", 6, 2, null],
  ["OLI-002", 8, 4, null],
  ["VAR-001", 40, 15, null],
];

// Batas minimum [cabang 1, cabang 2] untuk produk tambahan.
const batasTambahan: Record<string, [number, number]> = {
  "BAN-004": [4, 4],
  "BAN-005": [4, 2],
  "OLI-002": [6, 3],
  "VAR-001": [10, 10],
};

// Penjualan contoh supaya ada status habis dan menipis, plus satu penjualan yang memecah dua batch.
const jualContoh: [string, number, number, string][] = [
  ["BAN-004", 1, 4, "CONTOH-JUAL-01"],
  ["BAN-001", 1, 12, "CONTOH-JUAL-02"],
  ["BAN-001", 2, 2, "CONTOH-JUAL-03"],
  ["BAN-005", 2, 1, "CONTOH-JUAL-04"],
];

/** PRNG kecil dengan benih tetap supaya hasil seed selalu sama. */
function acak(benih: number) {
  let a = benih;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedContohAndrew(prisma: PrismaClient): Promise<void> {
  const owner = await prisma.pengguna.findUniqueOrThrow({ where: { username: "owner.contoh" } });
  const pelaku: Pelaku = { uid: owner.id, peran: "owner", cabangId: null };
  const cabang = await prisma.cabang.findMany({ orderBy: { id: "asc" } });
  const pcs = await prisma.satuan.findUniqueOrThrow({ where: { nama: "pcs" } });

  for (const p of produkTambahan) {
    await prisma.produk.upsert({
      where: { kode: p.kode },
      update: {},
      create: { kode: p.kode, nama: p.nama, kategoriId: p.kategoriId, merek: p.merek, ukuran: p.ukuran, hargaAcuan: p.harga },
    });
  }
  const produk = await prisma.produk.findMany({ where: { kategori: { pakaiStok: true } }, orderBy: { id: "asc" } });
  const perKode = new Map(produk.map((p) => [p.kode, p]));

  if (!(await prisma.barangMasuk.findUnique({ where: { nomorPenerimaan: NOMOR_BM } }))) {
    const tanggalTerima = new Date("2026-11-18T03:00:00.000Z");
    const bm = await prisma.barangMasuk.create({
      data: {
        nomorPenerimaan: NOMOR_BM,
        pemasok: "Distributor Contoh",
        jenisPemasok: "distributor",
        penggunaId: owner.id,
        tanggalPesan: new Date("2026-11-13"),
        tanggalTerima,
      },
    });
    await prisma.$transaction(async (tx) => {
      for (const [kode, j1, j2, hargaBaru] of masukKedua) {
        const p = perKode.get(kode)!;
        const hargaJual = hargaBaru ?? Number(p.hargaAcuan);
        const hargaBeli = Math.round((hargaJual * 0.85) / 1000) * 1000;
        for (const [i, jumlah] of [j1, j2].entries()) {
          if (!jumlah) continue;
          const c = cabang[i];
          const detail = await tx.detailBarangMasuk.create({
            data: {
              barangMasukId: bm.id,
              produkId: p.id,
              cabangId: c.id,
              jumlah,
              hargaBeli,
              hargaJual,
              satuanId: pcs.id,
              jumlahSatuan: jumlah,
              isiSatuan: 1,
              hargaBeliSatuan: hargaBeli,
            },
          });
          await tambahStokBatch(tx, pelaku, {
            detailBarangMasukId: detail.id,
            produkId: p.id,
            cabangId: c.id,
            jumlah,
            hargaBeli,
            hargaJual,
            tanggalMasuk: tanggalTerima,
            refId: NOMOR_BM,
          });
          const batas = batasTambahan[kode];
          if (batas) {
            await tx.stokCabang.update({
              where: { produkId_cabangId: { produkId: p.id, cabangId: c.id } },
              data: { batasMinimum: batas[i] },
            });
          }
        }
      }
      for (const [kode, cabangId, jumlah, ref] of jualContoh) {
        await kurangiStokFifo(tx, pelaku, { produkId: perKode.get(kode)!.id, cabangId, jumlah, tipe: "jual", refId: ref });
      }
    });
  }

  if (await prisma.modelForecast.findUnique({ where: { versi: VERSI_MODEL } })) return;

  // Deret mingguan relatif terhadap minggu saat seed dijalankan: 12 minggu lalu sampai 11 minggu ke depan.
  const seninIni = seninDari(isoWib(new Date()));
  const model = await prisma.modelForecast.create({
    data: {
      versi: VERSI_MODEL,
      dilatihPada: new Date(`${seninIni}T01:00:00.000Z`),
      wape: 18.4,
      mape: 21.7,
      wapeBaseline: 20.9,
      horizonMinggu: 12,
      contoh: true,
      catatan: "Dibuat seed untuk mencoba tampilan. Angka acak berpola, bukan prediksi.",
    },
  });

  const rnd = acak(2026);
  const baris: {
    modelId: number;
    produkId: number;
    cabangId: number;
    minggu: Date;
    aktual: number | null;
    prediksi: number | null;
    batasBawah: number | null;
    batasAtas: number | null;
  }[] = [];
  const laju = new Map<string, { pred: number[]; aktual: number[] }>();
  for (const p of produk) {
    // Laju dasar per minggu: ban dan oli lebih cepat dari velg, pentil paling cepat.
    const dasar = p.kategoriId === 1 ? 4 : p.kategoriId === 2 ? 1.5 : p.kategoriId === 3 ? 3 : 6;
    for (const c of cabang) {
      const skala = c.id === cabang[0].id ? 1.2 : 0.8;
      const catatan = { pred: [] as number[], aktual: [] as number[] };
      for (let w = -12; w < 12; w++) {
        const minggu = tambahHari(seninIni, w * 7);
        const bulanHari = minggu.slice(5);
        // Naik menjelang dan selama libur akhir tahun (pertengahan Desember sampai awal Januari).
        const musim = bulanHari >= "12-14" || bulanHari <= "01-04" ? 1.6 : 1;
        const nilai = dasar * skala * musim * (1 + 0.15 * Math.sin(w / 2));
        if (w < 0) {
          const aktual = Math.max(0, Math.round(nilai * (0.75 + rnd() * 0.5)));
          catatan.aktual.push(aktual);
          baris.push({ modelId: model.id, produkId: p.id, cabangId: c.id, minggu: new Date(`${minggu}T00:00:00Z`), aktual, prediksi: null, batasBawah: null, batasAtas: null });
        } else {
          const prediksi = Math.round(nilai * 100) / 100;
          catatan.pred.push(prediksi);
          baris.push({
            modelId: model.id,
            produkId: p.id,
            cabangId: c.id,
            minggu: new Date(`${minggu}T00:00:00Z`),
            aktual: null,
            prediksi,
            batasBawah: Math.round(prediksi * 0.75 * 100) / 100,
            batasAtas: Math.round(prediksi * 1.3 * 100) / 100,
          });
        }
      }
      laju.set(`${p.id}|${c.id}`, catatan);
    }
  }
  await prisma.prediksiMingguan.createMany({ data: baris });

  const stok = await prisma.stokCabang.findMany();
  const hariIni = isoWib(new Date());
  let penjelasanDipakai = false;
  for (const p of produk) {
    for (const c of cabang) {
      const { pred, aktual } = laju.get(`${p.id}|${c.id}`)!;
      const jumlah = stok.find((s) => s.produkId === p.id && s.cabangId === c.id)?.jumlah ?? 0;
      const lajuMinggu = pred[0];
      const leadTime = p.kategoriId === 1 || p.kategoriId === 2 ? 5 : 3;
      const safety = Math.ceil(lajuMinggu);
      const prediksiLead = Math.ceil((lajuMinggu / 7) * leadTime);
      const saran = Math.max(0, prediksiLead + safety - jumlah);
      const hariKeSafety = (jumlah - safety) / (lajuMinggu / 7);
      const saranTanggal = saran > 0 ? tambahHari(hariIni, Math.max(0, Math.floor(hariKeSafety - leadTime))) : tambahHari(hariIni, 28);
      const empat = aktual.slice(-4);
      const penjelasan =
        saran > 0 && !penjelasanDipakai
          ? `[CONTOH] Penjualan ${p.nama} di ${c.nama} biasanya naik menjelang libur akhir tahun. Stok tinggal ${jumlah} pcs, sedangkan pemasok butuh sekitar ${leadTime} hari. Memesan ${saran} pcs hari ini menjaga stok aman sampai minggu depan.`
          : null;
      if (penjelasan) penjelasanDipakai = true;
      await prisma.rekomendasiRestock.create({
        data: {
          produkId: p.id,
          cabangId: c.id,
          modelId: model.id,
          prediksiKebutuhan: Math.round(pred.slice(0, 4).reduce((a, b) => a + b, 0)),
          saranJumlah: saran,
          saranTanggal: new Date(`${saranTanggal}T00:00:00Z`),
          penjelasanAi: penjelasan,
          rataMingguan: Math.round((empat.reduce((a, b) => a + b, 0) / empat.length) * 100) / 100,
          leadTimeHari: leadTime,
          safetyStock: safety,
          dibuat: new Date(`${seninIni}T02:00:00.000Z`),
        },
      });
    }
  }
}
