import { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { GalatApi } from "@/lib/api";
import type { FilterLaporan } from "../skema";

type RekapNota = { periode: string; cabangId: number; cabang: string; nota: string; penjualan: string };
type RekapDetail = { periode: string; cabangId: number; barang: string; jasa: string; diskon: string };
type JumlahMutasi = { masuk: string; keluar: string; total: bigint };
type BarisMutasi = { produkId: number; kode: string; nama: string; cabangId: number; cabang: string; masuk: string; keluar: string; jual: string; void: string };
type RentangLaporan = Pick<FilterLaporan, "dari" | "sampai" | "cabangId">;
const PER_HALAMAN = 20;
const teks = (nilai: unknown) => Prisma.Decimal.isDecimal(nilai) ? nilai.toFixed(0) : String(nilai ?? 0);
const jumlahMasukKeluar = Prisma.sql`COALESCE(SUM(CASE WHEN b.perubahan > 0 THEN b.perubahan ELSE 0 END), 0) AS masuk,
  COALESCE(SUM(CASE WHEN b.perubahan < 0 THEN -b.perubahan ELSE 0 END), 0) AS keluar`;

function periodeNota(kelompok: FilterLaporan["kelompok"]) {
  const format = kelompok === "harian" ? "%Y-%m-%d" : "%Y-%m";
  return Prisma.sql`DATE_FORMAT(DATE_ADD(t.waktu_transaksi, INTERVAL 7 HOUR), ${format})`;
}

function saringanLaporan({ dari, sampai, cabangId }: RentangLaporan) {
  const awal = new Date(`${dari}T00:00:00+07:00`);
  const akhir = new Date(`${sampai}T23:59:59.999+07:00`);
  return {
    nota: Prisma.sql`t.status = 'selesai' AND t.waktu_transaksi >= ${awal} AND t.waktu_transaksi <= ${akhir}
      ${cabangId ? Prisma.sql`AND t.cabang_id = ${cabangId}` : Prisma.empty}`,
    stok: Prisma.sql`b.waktu >= ${awal} AND b.waktu <= ${akhir}
      ${cabangId ? Prisma.sql`AND b.cabang_id = ${cabangId}` : Prisma.empty}`,
  };
}

export async function ambilRekapNota(tx: Prisma.TransactionClient, filter: RentangLaporan & Pick<FilterLaporan, "kelompok">) {
  const periode = periodeNota(filter.kelompok);
  const saringan = saringanLaporan(filter).nota;
  // Total berasal dari transaksi agar nota dengan beberapa batch hanya dihitung satu kali.
  const nota = await tx.$queryRaw<RekapNota[]>`
    SELECT ${periode} AS periode, t.cabang_id AS cabangId, c.nama AS cabang, COUNT(*) AS nota, COALESCE(SUM(t.total), 0) AS penjualan
    FROM transaksi t JOIN cabang c ON c.id = t.cabang_id WHERE ${saringan}
    GROUP BY periode, t.cabang_id, c.nama ORDER BY periode, t.cabang_id`;
  return nota.map((n) => ({ ...n, cabangId: Number(n.cabangId), nota: teks(n.nota), penjualan: teks(n.penjualan) }));
}

export async function ambilRingkasanMutasiCabang(tx: Prisma.TransactionClient, filter: RentangLaporan) {
  const saringan = saringanLaporan(filter).stok;
  const mutasi = await tx.$queryRaw<{ cabangId: number; masuk: string; keluar: string }[]>`
    SELECT b.cabang_id AS cabangId, ${jumlahMasukKeluar}
    FROM buku_stok b WHERE ${saringan} GROUP BY b.cabang_id`;
  return mutasi.map((m) => ({ cabangId: Number(m.cabangId), masuk: teks(m.masuk), keluar: teks(m.keluar) }));
}

export function gabungkanRekap(nota: RekapNota[], detail: RekapDetail[]) {
  const perPeriode = new Map(detail.map((d) => [`${d.periode}:${d.cabangId}`, d]));
  const baris = nota.map((n) => {
    const d = perPeriode.get(`${n.periode}:${n.cabangId}`);
    const diskon = teks(d?.diskon);
    return { ...n, diskon, barang: teks(d?.barang), jasa: teks(d?.jasa), subtotal: (BigInt(n.penjualan) + BigInt(diskon)).toString() };
  });
  const jumlah = (k: "nota" | "penjualan" | "diskon" | "barang" | "jasa" | "subtotal") => baris.reduce((n, b) => n + BigInt(b[k]), BigInt(0)).toString();
  return { baris, ringkasan: { nota: jumlah("nota"), penjualan: jumlah("penjualan"), diskon: jumlah("diskon"), barang: jumlah("barang"), jasa: jumlah("jasa"), subtotal: jumlah("subtotal") } };
}

/** Pemanggil membaca semua query di satu snapshot agar ringkasan dan rincian konsisten. */
export async function ambilLaporan(tx: Prisma.TransactionClient, sesi: Sesi, filter: FilterLaporan) {
  if (sesi.peran !== "owner") throw new GalatApi(403, "DITOLAK", "Laporan hanya dapat dibuka owner.");
  const periode = periodeNota(filter.kelompok);
  const { nota: saringanNota, stok: saringanStok } = saringanLaporan(filter);
  const nota = await ambilRekapNota(tx, filter);
  const detail = await tx.$queryRaw<RekapDetail[]>`
    SELECT ${periode} AS periode, t.cabang_id AS cabangId,
      COALESCE(SUM(CASE WHEN d.batch_id IS NOT NULL THEN d.jumlah ELSE 0 END), 0) AS barang,
      COALESCE(SUM(CASE WHEN d.batch_id IS NULL THEN d.jumlah ELSE 0 END), 0) AS jasa, COALESCE(SUM(d.diskon), 0) AS diskon
    FROM transaksi t JOIN detail_transaksi d ON d.transaksi_id = t.id WHERE ${saringanNota}
    GROUP BY periode, t.cabang_id ORDER BY periode, t.cabang_id`;
  const [mutasi] = await tx.$queryRaw<JumlahMutasi[]>`
    SELECT ${jumlahMasukKeluar}, COUNT(DISTINCT b.cabang_id, b.produk_id) AS total FROM buku_stok b WHERE ${saringanStok}`;
  const total = Number(mutasi.total);
  const halaman = Math.min(filter.halamanStok, Math.max(1, Math.ceil(total / PER_HALAMAN)));
  const stok = await tx.$queryRaw<BarisMutasi[]>`
    SELECT b.produk_id AS produkId, p.kode, p.nama, b.cabang_id AS cabangId, c.nama AS cabang,
      SUM(CASE WHEN b.perubahan > 0 THEN b.perubahan ELSE 0 END) AS masuk,
      SUM(CASE WHEN b.perubahan < 0 THEN -b.perubahan ELSE 0 END) AS keluar,
      SUM(CASE WHEN b.tipe = 'jual' THEN -b.perubahan ELSE 0 END) AS jual,
      SUM(CASE WHEN b.tipe = 'void' THEN b.perubahan ELSE 0 END) AS void
    FROM buku_stok b JOIN produk p ON p.id = b.produk_id JOIN cabang c ON c.id = b.cabang_id WHERE ${saringanStok}
    GROUP BY b.produk_id, p.kode, p.nama, b.cabang_id, c.nama ORDER BY c.nama, b.cabang_id, p.kode, b.produk_id
    LIMIT ${PER_HALAMAN} OFFSET ${(halaman - 1) * PER_HALAMAN}`;
  return {
    filter,
    penjualan: gabungkanRekap(nota, detail.map((d) => ({ ...d, cabangId: Number(d.cabangId), barang: teks(d.barang), jasa: teks(d.jasa), diskon: teks(d.diskon) }))),
    stok: {
      ringkasan: { masuk: teks(mutasi.masuk), keluar: teks(mutasi.keluar), bersih: (BigInt(teks(mutasi.masuk)) - BigInt(teks(mutasi.keluar))).toString() },
      baris: stok.map((s) => ({ ...s, produkId: Number(s.produkId), cabangId: Number(s.cabangId), masuk: teks(s.masuk), keluar: teks(s.keluar), jual: teks(s.jual), void: teks(s.void), bersih: (BigInt(teks(s.masuk)) - BigInt(teks(s.keluar))).toString() })),
      meta: { halaman, per: PER_HALAMAN, total },
    },
  };
}

export type Laporan = Awaited<ReturnType<typeof ambilLaporan>>;
