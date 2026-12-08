import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type {
  FilterProduk,
  KategoriDto,
  KodeBerikutnyaDto,
  ProdukDto,
  SatuanMasterDto,
  SatuanProdukDto,
  StokCabangDto,
} from "../tipe";
import { pecahStok, prefixDariNamaKategori, saranKodeBerikutnya } from "./satuan";
import { tidakDitemukan } from "./umum";

// ---------------------------------------------------------------------------
// Kategori dan satuan master
// ---------------------------------------------------------------------------

const pilihKategori = {
  id: true,
  nama: true,
  tipe: true,
  pakaiStok: true,
  aktif: true,
} satisfies Prisma.KategoriSelect;

type BarisKategori = Prisma.KategoriGetPayload<{ select: typeof pilihKategori }>;

export function keKategoriDto(k: BarisKategori, jumlahProduk: number): KategoriDto {
  return { ...k, jumlahProduk };
}

export async function daftarKategori(aktif?: boolean): Promise<KategoriDto[]> {
  const baris = await db.kategori.findMany({
    where: aktif === undefined ? {} : { aktif },
    select: { ...pilihKategori, _count: { select: { produk: true } } },
    orderBy: { nama: "asc" },
  });
  return baris.map(({ _count, ...k }) => keKategoriDto(k, _count.produk));
}

export async function daftarSatuanMaster(): Promise<SatuanMasterDto[]> {
  return db.satuan.findMany({
    where: { aktif: true },
    select: { id: true, nama: true, isiTetap: true, aktif: true },
    orderBy: { id: "asc" },
  });
}

// ---------------------------------------------------------------------------
// Daftar produk
// ---------------------------------------------------------------------------

export const pilihProduk = {
  id: true,
  kode: true,
  nama: true,
  merek: true,
  ukuran: true,
  barcode: true,
  hargaAcuan: true,
  aktif: true,
  kategori: { select: { id: true, nama: true, tipe: true } },
  stokCabang: { select: { cabangId: true, jumlah: true, batasMinimum: true } },
  produkSatuan: { where: { aktif: true }, select: { isi: true, satuan: { select: { nama: true } } } },
} satisfies Prisma.ProdukSelect;

type BarisProduk = Prisma.ProdukGetPayload<{ select: typeof pilihProduk }>;
export type DaftarCabang = { id: number; nama: string }[];

export async function ambilDaftarCabang(): Promise<DaftarCabang> {
  return db.cabang.findMany({ select: { id: true, nama: true }, orderBy: { id: "asc" } });
}

function stokPerCabang(p: BarisProduk, cabang: DaftarCabang): StokCabangDto[] {
  const satuan = p.produkSatuan.map((s) => ({ nama: s.satuan.nama, isi: s.isi }));
  const hasil: StokCabangDto[] = [];
  for (const c of cabang) {
    const stok = p.stokCabang.find((s) => s.cabangId === c.id);
    if (!stok) continue;
    hasil.push({
      cabangId: c.id,
      cabang: c.nama,
      jumlah: stok.jumlah,
      batasMinimum: stok.batasMinimum,
      menipis: stok.batasMinimum > 0 && stok.jumlah <= stok.batasMinimum,
      pecahan: pecahStok(stok.jumlah, satuan),
    });
  }
  return hasil;
}

export function keProdukDto(p: BarisProduk, cabang: DaftarCabang): ProdukDto {
  return {
    id: p.id,
    kode: p.kode,
    nama: p.nama,
    kategori: p.kategori,
    merek: p.merek,
    ukuran: p.ukuran,
    barcode: p.barcode,
    hargaAcuan: p.hargaAcuan?.toString() ?? null,
    aktif: p.aktif,
    stok: stokPerCabang(p, cabang),
  };
}

function syaratCari(q: string): Prisma.ProdukWhereInput {
  // Kolasi MySQL tidak peka huruf besar, jadi `contains` cukup.
  return {
    OR: [
      { kode: { contains: q } },
      { nama: { contains: q } },
      { merek: { contains: q } },
      { ukuran: { contains: q } },
      { barcode: { contains: q } },
    ],
  };
}

function syaratProduk(filter: FilterProduk): Prisma.ProdukWhereInput {
  const syarat: Prisma.ProdukWhereInput[] = [];
  if (filter.q) syarat.push(syaratCari(filter.q));
  if (filter.kategoriId) syarat.push({ kategoriId: filter.kategoriId });
  if (filter.aktif) syarat.push({ aktif: filter.aktif === "true" });
  if (filter.menipis) {
    const menipis = { batasMinimum: { gt: 0 }, jumlah: { lte: db.stokCabang.fields.batasMinimum } };
    syarat.push({ stokCabang: { some: menipis } });
  }
  return { AND: syarat };
}

export async function daftarProduk(
  filter: FilterProduk,
  halaman: { lewati: number; per: number },
): Promise<{ data: ProdukDto[]; total: number }> {
  const where = syaratProduk(filter);
  const [baris, total, cabang] = await Promise.all([
    db.produk.findMany({ where, select: pilihProduk, orderBy: { kode: "asc" }, skip: halaman.lewati, take: halaman.per }),
    db.produk.count({ where }),
    ambilDaftarCabang(),
  ]);
  return { data: baris.map((p) => keProdukDto(p, cabang)), total };
}

// ---------------------------------------------------------------------------
// Saran kode dan satuan produk
// ---------------------------------------------------------------------------

export async function kodeBerikutnya(kategoriId: number): Promise<KodeBerikutnyaDto> {
  const kategori = await db.kategori.findUnique({ where: { id: kategoriId }, select: { nama: true } });
  if (!kategori) throw tidakDitemukan("Kategori");
  const produk = await db.produk.findMany({ where: { kategoriId }, select: { kode: true } });
  const kode = saranKodeBerikutnya(
    produk.map((p) => p.kode),
    prefixDariNamaKategori(kategori.nama),
  );
  return { kode };
}

export async function satuanProduk(produkId: number): Promise<SatuanProdukDto[]> {
  const produk = await db.produk.findUnique({ where: { id: produkId }, select: { id: true } });
  if (!produk) throw tidakDitemukan("Produk");
  const baris = await db.produkSatuan.findMany({
    where: { produkId },
    select: { id: true, satuanId: true, isi: true, aktif: true, satuan: { select: { nama: true, isiTetap: true } } },
    orderBy: { isi: "asc" },
  });
  return baris.map((s) => ({
    id: s.id,
    satuanId: s.satuanId,
    nama: s.satuan.nama,
    isi: s.isi,
    isiTetap: s.satuan.isiTetap,
    aktif: s.aktif,
  }));
}
