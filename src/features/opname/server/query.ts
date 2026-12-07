import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import { pastikanCabang, type Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import { DAFTAR_ALASAN } from "../label";
import type {
  AlasanSelisih,
  BarisOpnameDto,
  BatchBerubahDto,
  FilterOpname,
  OpnameDetailDto,
  OpnameRingkasDto,
  RingkasanAlasanDto,
  RingkasanOpnameDto,
} from "../tipe";

type Halaman = { per: number; lewati: number };

/** Admin selalu cabangnya sendiri; owner boleh menyaring cabang mana pun. */
function cabangYangDilihat(sesi: Pick<Sesi, "peran" | "cabangId">, cabangIdFilter?: number): number | undefined {
  if (sesi.peran === "admin") return sesi.cabangId ?? undefined;
  return cabangIdFilter;
}

const pilihRingkas = {
  id: true,
  nomor: true,
  tanggal: true,
  status: true,
  cabang: { select: { id: true, nama: true } },
  _count: { select: { detail: true } },
} satisfies Prisma.StokOpnameSelect;

type BarisRingkas = Prisma.StokOpnameGetPayload<{ select: typeof pilihRingkas }>;

function keRingkasDto(o: BarisRingkas, jumlahBerselisih: number): OpnameRingkasDto {
  return {
    id: o.id,
    nomor: o.nomor,
    cabang: o.cabang,
    tanggal: o.tanggal.toISOString(),
    status: o.status,
    jumlahBaris: o._count.detail,
    jumlahBerselisih,
  };
}

async function hitungBerselisih(opnameId: number[]): Promise<Map<number, number>> {
  if (opnameId.length === 0) return new Map();
  const grup = await db.detailOpname.groupBy({
    by: ["opnameId"],
    where: { opnameId: { in: opnameId }, selisih: { not: 0 } },
    _count: { _all: true },
  });
  return new Map(grup.map((g) => [g.opnameId, g._count._all]));
}

export async function daftarOpname(
  sesi: Sesi,
  filter: FilterOpname,
  halaman: Halaman,
): Promise<{ data: OpnameRingkasDto[]; total: number }> {
  const where: Prisma.StokOpnameWhereInput = {};
  if (filter.status) where.status = filter.status;
  const cabangId = cabangYangDilihat(sesi, filter.cabangId);
  if (cabangId !== undefined) where.cabangId = cabangId;

  const [baris, total] = await Promise.all([
    db.stokOpname.findMany({
      where,
      select: pilihRingkas,
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      skip: halaman.lewati,
      take: halaman.per,
    }),
    db.stokOpname.count({ where }),
  ]);
  const berselisih = await hitungBerselisih(baris.map((b) => b.id));
  return { data: baris.map((b) => keRingkasDto(b, berselisih.get(b.id) ?? 0)), total };
}

const pilihDetail = {
  ...pilihRingkas,
  submittedAt: true,
  finalizedAt: true,
  catatanOwner: true,
  penginput: { select: { id: true, username: true } },
  finalisator: { select: { id: true, username: true } },
  detail: {
    select: {
      produkId: true,
      stokSistem: true,
      stokFisik: true,
      selisih: true,
      alasanSelisih: true,
      keteranganSelisih: true,
      stockBeforeAdjustment: true,
      produk: { select: { kode: true, nama: true, kategori: { select: { nama: true } } } },
    },
    orderBy: { produk: { nama: "asc" } },
  },
} satisfies Prisma.StokOpnameSelect;

type BarisDetail = Prisma.StokOpnameGetPayload<{ select: typeof pilihDetail }>["detail"][number];

function keBarisDto(b: BarisDetail): BarisOpnameDto {
  const sebelum = b.stockBeforeAdjustment;
  return {
    produkId: b.produkId,
    kode: b.produk.kode,
    nama: b.produk.nama,
    kategori: b.produk.kategori.nama,
    stokSistem: b.stokSistem,
    stokFisik: b.stokFisik,
    selisih: b.selisih,
    alasanSelisih: b.alasanSelisih,
    keteranganSelisih: b.keteranganSelisih,
    stokSebelumKoreksi: sebelum,
    stokAkhir: sebelum === null ? null : sebelum + b.selisih,
  };
}

/** Harga beli batch tertua yang masih bersisa, atau batch terbaru bila semua habis (PRD aturan owner 1). */
async function hargaBeliAcuan(cabangId: number, produkId: number[]): Promise<Map<number, number>> {
  if (produkId.length === 0) return new Map();
  const batch = await db.batchStok.findMany({
    where: { cabangId, produkId: { in: produkId } },
    select: { produkId: true, sisa: true, hargaBeli: true },
    orderBy: [{ tanggalMasuk: "asc" }, { id: "asc" }],
  });
  const hasil = new Map<number, number>();
  for (const id of produkId) {
    const milikProduk = batch.filter((b) => b.produkId === id);
    const pilihan = milikProduk.find((b) => b.sisa > 0) ?? milikProduk.at(-1);
    if (pilihan) hasil.set(id, pilihan.hargaBeli.toNumber());
  }
  return hasil;
}

async function susunRingkasan(cabangId: number, baris: BarisOpnameDto[]): Promise<RingkasanOpnameDto> {
  const berselisih = baris.filter((b) => b.selisih !== 0);
  const harga = await hargaBeliAcuan(cabangId, berselisih.map((b) => b.produkId));
  const nilaiBaris = (b: BarisOpnameDto) => b.selisih * (harga.get(b.produkId) ?? 0);

  const kelompok: (AlasanSelisih | null)[] = [...DAFTAR_ALASAN, null];
  const perAlasan: RingkasanAlasanDto[] = kelompok.flatMap((alasan) => {
    const anggota = berselisih.filter((b) => b.alasanSelisih === alasan);
    if (anggota.length === 0) return [];
    return [
      {
        alasan,
        jumlahBaris: anggota.length,
        unit: anggota.reduce((n, b) => n + b.selisih, 0),
        estimasiNilai: String(anggota.reduce((n, b) => n + nilaiBaris(b), 0)),
      },
    ];
  });
  return {
    jumlahProduk: baris.length,
    jumlahBerselisih: berselisih.length,
    perAlasan,
    estimasiNilai: String(berselisih.reduce((n, b) => n + nilaiBaris(b), 0)),
  };
}

/** Batch yang berubah karena finalisasi, dari buku_stok bernomor opname ini. */
async function batchBerubah(nomor: string, cabangId: number): Promise<BatchBerubahDto[]> {
  const buku = await db.bukuStok.findMany({
    where: { refId: nomor, cabangId, tipe: "opname" },
    select: {
      batchId: true,
      produkId: true,
      perubahan: true,
      produk: { select: { nama: true } },
      batch: { select: { sumber: true, tanggalMasuk: true } },
    },
    orderBy: { id: "asc" },
  });
  return buku.flatMap((b) => {
    if (b.batchId === null || b.batch === null) return [];
    return [
      {
        batchId: b.batchId,
        produkId: b.produkId,
        nama: b.produk.nama,
        perubahan: b.perubahan,
        batchPenyesuaian: b.batch.sumber === "opname",
        tanggalMasuk: b.batch.tanggalMasuk.toISOString(),
      },
    ];
  });
}

export async function detailOpname(sesi: Sesi, id: number): Promise<OpnameDetailDto> {
  const o = await db.stokOpname.findUnique({ where: { id }, select: pilihDetail });
  if (!o) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Opname tidak ditemukan.");
  pastikanCabang(sesi, o.cabang.id);

  const baris = o.detail.map(keBarisDto);
  const berselisih = baris.filter((b) => b.selisih !== 0).length;
  const [ringkasan, batch] = await Promise.all([
    susunRingkasan(o.cabang.id, baris),
    o.status === "FINALIZED" ? batchBerubah(o.nomor, o.cabang.id) : Promise.resolve([]),
  ]);
  return {
    ...keRingkasDto(o, berselisih),
    penginput: o.penginput,
    submittedAt: o.submittedAt ? o.submittedAt.toISOString() : null,
    finalizedAt: o.finalizedAt ? o.finalizedAt.toISOString() : null,
    finalisator: o.finalisator,
    catatanOwner: o.catatanOwner,
    baris,
    ringkasan,
    batchBerubah: batch,
  };
}
