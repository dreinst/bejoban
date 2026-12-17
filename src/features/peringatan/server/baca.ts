/**
 * Pembacaan daftar dan ringkasan peringatan (docs/prd/03-peringatan-stok.md).
 *
 * Sengaja tanpa "server-only" dan menerima klien database (seperti batas-tx.ts) supaya urutan, saringan
 * tingkat, dan ringkasan bisa diuji dengan node:test terhadap MySQL. Route handler memakai ./query.ts.
 */
import { subDays } from "date-fns";
import type { Peran } from "@/features/auth/peran";
import type { Prisma } from "@/generated/prisma/client";
import type {
  FilterPeringatan,
  PeringatanDto,
  RingkasanPeringatanDto,
  StokCabangLainDto,
  TingkatPeringatan,
} from "../tipe";

/** Cukup model yang dibaca, supaya klien biasa maupun klien transaksi bisa dipakai. */
export type KlienBaca = Pick<Prisma.TransactionClient, "peringatanStok" | "stokCabang" | "cabang">;
export type SesiBaca = { peran: Peran; cabangId: number | null };

/** Riwayat peringatan yang sudah tertutup hanya ditampilkan untuk rentang ini (PRD 03). */
const HARI_RIWAYAT = 30;

type Halaman = { per: number; lewati: number };

/** Admin hanya melihat cabangnya; owner boleh menyaring cabang mana pun. */
export function cabangYangDilihat(sesi: SesiBaca, cabangIdFilter?: number): number | undefined {
  if (sesi.peran === "admin") return sesi.cabangId ?? undefined;
  return cabangIdFilter;
}

function syaratProduk(filter: FilterPeringatan): Prisma.ProdukWhereInput {
  const syarat: Prisma.ProdukWhereInput = {};
  if (filter.kategoriId !== undefined) syarat.kategoriId = filter.kategoriId;
  const q = filter.q?.trim();
  if (q) syarat.OR = [{ nama: { contains: q } }, { kode: { contains: q } }];
  return syarat;
}

/** Peringatan aktif selalu stoknya di bawah atau sama dengan batas, jadi tingkat cukup dibedakan dari stok 0. */
function syaratTingkat(tingkat: TingkatPeringatan): Prisma.IntFilter {
  if (tingkat === "habis") return { equals: 0 };
  return { gt: 0 };
}

export function syaratDaftar(sesi: SesiBaca, filter: FilterPeringatan): Prisma.PeringatanStokWhereInput {
  const status = filter.status ?? "aktif";
  const syaratStok: Prisma.StokCabangWhereInput = { produk: syaratProduk(filter) };
  const cabangId = cabangYangDilihat(sesi, filter.cabangId);
  if (cabangId !== undefined) syaratStok.cabangId = cabangId;
  // Tingkat hanya bermakna untuk peringatan aktif; di riwayat stoknya bisa sudah naik, jadi saringan diabaikan.
  if (status === "aktif" && filter.tingkat !== undefined) syaratStok.jumlah = syaratTingkat(filter.tingkat);

  const syarat: Prisma.PeringatanStokWhereInput = { status, stokCabang: syaratStok };
  if (status === "ditutup") syarat.ditutup = { gte: subDays(new Date(), HARI_RIWAYAT) };
  return syarat;
}

const pilihPeringatan = {
  id: true,
  status: true,
  dibuat: true,
  ditutup: true,
  stokCabang: {
    select: {
      jumlah: true,
      batasMinimum: true,
      cabang: { select: { id: true, nama: true } },
      produk: { select: { id: true, kode: true, nama: true } },
    },
  },
} satisfies Prisma.PeringatanStokSelect;

type BarisPeringatan = Prisma.PeringatanStokGetPayload<{ select: typeof pilihPeringatan }>;

/** Stok semua cabang untuk produk-produk ini dalam satu query, dikelompokkan per produk. */
async function stokPerProduk(klien: KlienBaca, produkId: number[]): Promise<Map<number, StokCabangLainDto[]>> {
  const baris = await klien.stokCabang.findMany({
    where: { produkId: { in: produkId } },
    select: { produkId: true, cabangId: true, jumlah: true, batasMinimum: true, cabang: { select: { nama: true } } },
    orderBy: { cabangId: "asc" },
  });
  const peta = new Map<number, StokCabangLainDto[]>();
  for (const b of baris) {
    const daftar = peta.get(b.produkId) ?? [];
    daftar.push({ cabangId: b.cabangId, nama: b.cabang.nama, jumlah: b.jumlah, batas: b.batasMinimum });
    peta.set(b.produkId, daftar);
  }
  return peta;
}

function kePeringatanDto(p: BarisPeringatan, stok: Map<number, StokCabangLainDto[]>): PeringatanDto {
  const { produk, cabang } = p.stokCabang;
  const semuaCabang = stok.get(produk.id) ?? [];
  return {
    id: p.id,
    status: p.status,
    dibuat: p.dibuat.toISOString(),
    ditutup: p.ditutup ? p.ditutup.toISOString() : null,
    produk,
    cabang,
    jumlah: p.stokCabang.jumlah,
    batas: p.stokCabang.batasMinimum,
    stokCabangLain: semuaCabang.filter((s) => s.cabangId !== cabang.id),
  };
}

/** Yang paling gawat (stok paling sedikit, habis lebih dulu) di atas supaya ditangani lebih dulu. */
const URUTAN_AKTIF: Prisma.PeringatanStokOrderByWithRelationInput[] = [
  { stokCabang: { jumlah: "asc" } },
  { dibuat: "desc" },
  { id: "desc" },
];
const URUTAN_RIWAYAT: Prisma.PeringatanStokOrderByWithRelationInput[] = [{ ditutup: "desc" }, { id: "desc" }];

export async function bacaDaftarPeringatan(
  klien: KlienBaca,
  sesi: SesiBaca,
  filter: FilterPeringatan,
  halaman: Halaman,
): Promise<{ data: PeringatanDto[]; total: number }> {
  const where = syaratDaftar(sesi, filter);
  const urutan = filter.status === "ditutup" ? URUTAN_RIWAYAT : URUTAN_AKTIF;
  const [baris, total] = await Promise.all([
    klien.peringatanStok.findMany({ where, select: pilihPeringatan, orderBy: urutan, skip: halaman.lewati, take: halaman.per }),
    klien.peringatanStok.count({ where }),
  ]);
  const stok = await stokPerProduk(klien, [...new Set(baris.map((b) => b.stokCabang.produk.id))]);
  return { data: baris.map((b) => kePeringatanDto(b, stok)), total };
}

function hitungHabis(stok: { jumlah: number }[]): number {
  return stok.filter((s) => s.jumlah === 0).length;
}

/** Murni (tanpa database) supaya hitungan per cabang dan habis bisa diuji langsung. */
export function susunRingkasan(
  cabang: { id: number; nama: string }[],
  stokAktif: { cabangId: number; jumlah: number }[],
): RingkasanPeringatanDto {
  const perCabang = cabang.map((c) => {
    const milikCabang = stokAktif.filter((s) => s.cabangId === c.id);
    return { cabangId: c.id, nama: c.nama, jumlah: milikCabang.length, habis: hitungHabis(milikCabang) };
  });
  return { totalAktif: stokAktif.length, totalHabis: hitungHabis(stokAktif), perCabang };
}

/** Jumlah peringatan aktif untuk lonceng dan dashboard. Admin hanya mendapat cabangnya. */
export async function bacaRingkasanPeringatan(klien: KlienBaca, sesi: SesiBaca): Promise<RingkasanPeringatanDto> {
  const cabangId = cabangYangDilihat(sesi);
  const [cabang, aktif] = await Promise.all([
    klien.cabang.findMany({
      where: cabangId === undefined ? undefined : { id: cabangId },
      select: { id: true, nama: true },
      orderBy: { id: "asc" },
    }),
    // Peringatan aktif paling banyak satu per produk per cabang, jadi barisnya sedikit dan cukup dihitung di sini.
    klien.peringatanStok.findMany({
      where: { status: "aktif", stokCabang: cabangId === undefined ? undefined : { cabangId } },
      select: { stokCabang: { select: { cabangId: true, jumlah: true } } },
    }),
  ]);
  return susunRingkasan(cabang, aktif.map((p) => p.stokCabang));
}
