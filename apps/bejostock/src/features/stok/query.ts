import "server-only";
import { db } from "@/lib/db";
import { batchTerdepan, urutFifo } from "./fifo";
import { labelTipeMutasi, statusCabang, statusTerburuk, type StatusStok } from "./status";

export const UKURAN_HALAMAN = 20;

export type CabangRingkas = { id: number; nama: string };

export type StokPerCabang = { cabangId: number; jumlah: number; batas: number; status: StatusStok };

export type BarisStok = {
  produkId: number;
  kode: string;
  nama: string;
  kategori: string;
  ukuran: string | null;
  perCabang: StokPerCabang[];
  total: number;
  status: StatusStok;
};

export type SaringanStok = { q: string; kategoriId: number | null; status: StatusStok | null; hal: number };

export type DaftarStok = {
  cabang: CabangRingkas[];
  kategori: { id: number; nama: string }[];
  /** Baris halaman `hal` (tabel desktop). */
  halaman: BarisStok[];
  /** Baris 1 sampai akhir halaman `hal` (daftar HP dengan tombol "Muat lagi"). */
  kumulatif: BarisStok[];
  totalCocok: number;
  totalBarang: number;
  jumlahHalaman: number;
};

/**
 * Stok kedua cabang dalam satu tabel. Jasa (kategori tanpa stok) tidak ikut.
 * Saringan status dihitung sesudah membaca, karena status bergantung pada stok semua cabang. Toko ini punya
 * ratusan sampai beberapa ribu barang, jadi membaca semua barang yang cocok lalu memotong per halaman masih ringan.
 */
export async function ambilDaftarStok(s: SaringanStok): Promise<DaftarStok> {
  const [cabang, kategori, totalBarang] = await Promise.all([
    db.cabang.findMany({ orderBy: { id: "asc" }, select: { id: true, nama: true } }),
    db.kategori.findMany({
      where: { aktif: true, pakaiStok: true },
      orderBy: { id: "asc" },
      select: { id: true, nama: true },
    }),
    db.produk.count({ where: { aktif: true, kategori: { pakaiStok: true } } }),
  ]);

  const kata = s.q.trim();
  // Kolasi utf8mb4_unicode_ci sudah tidak membedakan huruf besar dan kecil, jadi `contains` cukup.
  const produk = await db.produk.findMany({
    where: {
      aktif: true,
      kategori: { pakaiStok: true },
      ...(s.kategoriId ? { kategoriId: s.kategoriId } : {}),
      ...(kata
        ? {
            OR: [
              { nama: { contains: kata } },
              { kode: { contains: kata } },
              { ukuran: { contains: kata } },
              { merek: { contains: kata } },
            ],
          }
        : {}),
    },
    orderBy: [{ kategoriId: "asc" }, { nama: "asc" }],
    select: {
      id: true,
      kode: true,
      nama: true,
      ukuran: true,
      kategori: { select: { nama: true } },
      stokCabang: { select: { cabangId: true, jumlah: true, batasMinimum: true } },
    },
  });

  const semua: BarisStok[] = produk.map((p) => {
    const perCabang = cabang.map((c) => {
      const sc = p.stokCabang.find((x) => x.cabangId === c.id);
      const jumlah = sc?.jumlah ?? 0;
      const batas = sc?.batasMinimum ?? 0;
      return { cabangId: c.id, jumlah, batas, status: statusCabang(jumlah, batas) };
    });
    return {
      produkId: p.id,
      kode: p.kode,
      nama: p.nama,
      kategori: p.kategori.nama,
      ukuran: p.ukuran,
      perCabang,
      total: perCabang.reduce((n, x) => n + x.jumlah, 0),
      status: statusTerburuk(perCabang.map((x) => x.status)),
    };
  });

  const cocok = s.status ? semua.filter((b) => b.status === s.status) : semua;
  const jumlahHalaman = Math.max(1, Math.ceil(cocok.length / UKURAN_HALAMAN));
  const hal = Math.min(Math.max(1, s.hal), jumlahHalaman);
  return {
    cabang,
    kategori,
    halaman: cocok.slice((hal - 1) * UKURAN_HALAMAN, hal * UKURAN_HALAMAN),
    kumulatif: cocok.slice(0, hal * UKURAN_HALAMAN),
    totalCocok: cocok.length,
    totalBarang,
    jumlahHalaman,
  };
}

export type RincianProduk = {
  produk: { id: number; kode: string; nama: string; kategori: string; ukuran: string | null };
  perCabang: (StokPerCabang & { namaCabang: string })[];
  batch: {
    id: number;
    namaCabang: string;
    tanggalMasuk: string;
    sisa: number;
    jumlahAwal: number;
    hargaJual: number;
    berikutnya: boolean;
  }[];
  mutasi: {
    id: number;
    waktu: string;
    namaCabang: string;
    sumber: string;
    perubahan: number;
    saldo: number;
  }[];
  adaMutasiLain: boolean;
};

/** Rincian satu produk untuk drawer: stok per cabang, batch FIFO, dan riwayat mutasi terbaru. */
export async function ambilRincianProduk(produkId: number, batasMutasi: number): Promise<RincianProduk | null> {
  const p = await db.produk.findUnique({
    where: { id: produkId },
    select: {
      id: true,
      kode: true,
      nama: true,
      ukuran: true,
      kategori: { select: { nama: true, pakaiStok: true } },
    },
  });
  if (!p || !p.kategori.pakaiStok) return null;

  const [cabang, stok, bersisa, habis, mutasi] = await Promise.all([
    db.cabang.findMany({ orderBy: { id: "asc" }, select: { id: true, nama: true } }),
    db.stokCabang.findMany({ where: { produkId }, select: { cabangId: true, jumlah: true, batasMinimum: true } }),
    db.batchStok.findMany({
      where: { produkId, sisa: { gt: 0 } },
      select: { id: true, cabangId: true, tanggalMasuk: true, sisa: true, jumlahAwal: true, hargaJual: true },
    }),
    // Beberapa batch yang sudah habis tetap ditampilkan supaya urutan FIFO terbaca.
    db.batchStok.findMany({
      where: { produkId, sisa: 0 },
      orderBy: { tanggalMasuk: "desc" },
      take: 3,
      select: { id: true, cabangId: true, tanggalMasuk: true, sisa: true, jumlahAwal: true, hargaJual: true },
    }),
    db.bukuStok.findMany({
      where: { produkId },
      orderBy: [{ waktu: "desc" }, { id: "desc" }],
      take: batasMutasi + 1,
      select: {
        id: true,
        waktu: true,
        tipe: true,
        refId: true,
        perubahan: true,
        saldoAkhir: true,
        cabang: { select: { nama: true } },
      },
    }),
  ]);

  const namaCabang = new Map(cabang.map((c) => [c.id, c.nama]));
  const terdepan = new Set(
    cabang
      .map((c) => batchTerdepan(bersisa.filter((b) => b.cabangId === c.id))?.id)
      .filter((id): id is number => id !== undefined),
  );

  return {
    produk: { id: p.id, kode: p.kode, nama: p.nama, kategori: p.kategori.nama, ukuran: p.ukuran },
    perCabang: cabang.map((c) => {
      const sc = stok.find((x) => x.cabangId === c.id);
      const jumlah = sc?.jumlah ?? 0;
      const batas = sc?.batasMinimum ?? 0;
      return { cabangId: c.id, namaCabang: c.nama, jumlah, batas, status: statusCabang(jumlah, batas) };
    }),
    batch: [...urutFifo(bersisa), ...habis].map((b) => ({
      id: b.id,
      namaCabang: namaCabang.get(b.cabangId) ?? "",
      tanggalMasuk: b.tanggalMasuk.toISOString(),
      sisa: b.sisa,
      jumlahAwal: b.jumlahAwal,
      hargaJual: Number(b.hargaJual),
      berikutnya: terdepan.has(b.id),
    })),
    mutasi: mutasi.slice(0, batasMutasi).map((m) => ({
      id: m.id,
      waktu: m.waktu.toISOString(),
      namaCabang: m.cabang.nama,
      sumber: `${labelTipeMutasi(m.tipe).replace(/^./, (h) => h.toUpperCase())}${m.refId ? ` ${m.refId}` : ""}`,
      perubahan: m.perubahan,
      saldo: m.saldoAkhir,
    })),
    adaMutasiLain: mutasi.length > batasMutasi,
  };
}
