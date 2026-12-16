import type { Prisma } from "@/generated/prisma/client";
import { isoWib, seninDari, tambahHari } from "./hitung";

export const HORIZON = 12;
export const JUMLAH_MINGGU = 52;

export type Pasangan = { produk_kode: string; cabang_kode: string };
export type Permintaan = {
  minggu_mulai: string;
  horizon_minggu: number;
  produk: { kode: string; kategori: string; merek: string | null; ukuran: string | null }[];
  stok: (Pasangan & { jumlah: number; batas_minimum: number; lead_time_hari: number | null })[];
  riwayat: (Pasangan & { minggu: string; terjual: number })[];
};

export function kunci(p: Pasangan) {
  return JSON.stringify([p.produk_kode, p.cabang_kode]);
}

export function mingguWib(sekarang: Date) {
  const mulai = seninDari(isoWib(sekarang));
  const lampau = Array.from({ length: JUMLAH_MINGGU }, (_, i) => tambahHari(mulai, (i - JUMLAH_MINGGU) * 7));
  return { mulai, lampau };
}

type Penjualan = { produkId: number; cabangId: number; pekan: number; terjual: number };
type Identitas = { produkId: number; cabangId: number };

export function isiRiwayat(
  stok: Pasangan[], ids: Map<string, Identitas>, lampau: string[], penjualan: Penjualan[],
): Permintaan["riwayat"] {
  const total = new Map(penjualan.map((p) => [`${p.produkId}/${p.cabangId}/${p.pekan}`, Number(p.terjual)]));
  return stok.flatMap(({ produk_kode, cabang_kode }) => {
    const { produkId, cabangId } = ids.get(kunci({ produk_kode, cabang_kode }))!;
    return lampau.map((minggu, i) => ({
      produk_kode, cabang_kode, minggu, terjual: total.get(`${produkId}/${cabangId}/${i}`) ?? 0,
    }));
  });
}

export async function susunPermintaan(db: Prisma.TransactionClient, sekarang: Date) {
  const { mulai, lampau } = mingguWib(sekarang);
  const awal = new Date(`${lampau[0]}T00:00:00+07:00`);
  const akhir = new Date(`${mulai}T00:00:00+07:00`);
  const produk = await db.produk.findMany({
    where: { aktif: true, kategori: { pakaiStok: true }, stokCabang: { some: {} } },
    select: {
      id: true, kode: true, merek: true, ukuran: true, kategori: { select: { nama: true } },
      stokCabang: { select: { cabang: { select: { id: true, kode: true } }, jumlah: true, batasMinimum: true } },
    },
  });

  // Selisih pekan dihitung dari Senin 00.00 WIB dalam UTC, termasuk ketika tahun berganti.
  const penjualan = await db.$queryRaw<Penjualan[]>`
    SELECT d.produk_id AS produkId, t.cabang_id AS cabangId,
           TIMESTAMPDIFF(WEEK, ${awal}, t.waktu_transaksi) AS pekan, SUM(d.jumlah) AS terjual
    FROM transaksi t JOIN detail_transaksi d ON d.transaksi_id = t.id
    WHERE t.status = 'selesai' AND t.waktu_transaksi >= ${awal} AND t.waktu_transaksi < ${akhir}
    GROUP BY d.produk_id, t.cabang_id, pekan`;

  // Satu dokumen penerimaan dihitung sekali meski produknya dipecah ke beberapa baris.
  const waktu = await db.$queryRaw<(Identitas & { hari: number })[]>`
    SELECT d.produk_id AS produkId, d.cabang_id AS cabangId,
           ROUND(AVG(DATEDIFF(b.tanggal_terima + INTERVAL 7 HOUR, b.tanggal_pesan))) AS hari
    FROM (SELECT DISTINCT produk_id, cabang_id, barang_masuk_id FROM detail_barang_masuk) d
    JOIN barang_masuk b ON b.id = d.barang_masuk_id
    WHERE b.tanggal_pesan <= DATE(b.tanggal_terima + INTERVAL 7 HOUR)
    GROUP BY d.produk_id, d.cabang_id`;
  const lama = new Map(waktu.map((w) => [`${w.produkId}/${w.cabangId}`, Number(w.hari)]));
  const ids = new Map<string, Identitas>();
  const stok = produk.flatMap((p) => p.stokCabang.map(({ cabang, jumlah, batasMinimum }) => {
    const kode = { produk_kode: p.kode, cabang_kode: cabang.kode };
    ids.set(kunci(kode), { produkId: p.id, cabangId: cabang.id });
    return { ...kode, jumlah, batas_minimum: batasMinimum, lead_time_hari: lama.get(`${p.id}/${cabang.id}`) ?? null };
  }));
  const badan: Permintaan = {
    minggu_mulai: mulai, horizon_minggu: HORIZON,
    produk: produk.map(({ kode, kategori, merek, ukuran }) => ({ kode, kategori: kategori.nama, merek, ukuran })),
    stok, riwayat: isiRiwayat(stok, ids, lampau, penjualan),
  };
  return { badan, ids };
}
