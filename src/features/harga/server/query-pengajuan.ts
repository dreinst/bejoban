import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import { pastikanCabang, type Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import { hitungMarginPersen, hitungSelisih } from "../hitung";
import type {
  BatchHargaDto,
  FilterBatch,
  FilterPengajuan,
  PengajuanDetailDto,
  PengajuanRingkasDto,
  RingkasanPengajuanDto,
  StatusPengajuan,
  TipePengajuan,
} from "../tipe";
import { statusHargaBanyakBatch } from "./harga-batch";

type Halaman = { per: number; lewati: number };

const TIPE_HARGA_BATCH: TipePengajuan[] = ["restock", "ubah_batch"];

/** Admin selalu cabangnya sendiri; owner boleh menyaring cabang mana pun. */
/** Admin selalu cabangnya sendiri; meminta cabang lain secara tegas ditolak 403, bukan dialihkan diam-diam. */
function cabangYangDilihat(sesi: Pick<Sesi, "peran" | "cabangId">, cabangIdFilter?: number): number | undefined {
  if (sesi.peran !== "admin") return cabangIdFilter;
  if (cabangIdFilter !== undefined) pastikanCabang(sesi, cabangIdFilter);
  return sesi.cabangId ?? undefined;
}

const pilihRingkas = {
  id: true,
  tipe: true,
  status: true,
  dibuat: true,
  diputuskan: true,
  hargaLama: true,
  hargaBaru: true,
  produk: { select: { id: true, kode: true, nama: true } },
  batch: { select: { cabang: { select: { id: true, nama: true } } } },
  pengaju: { select: { id: true, username: true } },
} satisfies Prisma.PengajuanHargaSelect;

type BarisRingkas = Prisma.PengajuanHargaGetPayload<{ select: typeof pilihRingkas }>;

/** Pengajuan harga batch selalu punya batch dan tipe restock/ubah_batch; baris lain (diskon lama) tidak ikut. */
function keRingkasDto(p: BarisRingkas): PengajuanRingkasDto | null {
  if (!p.batch || p.tipe === "diskon") return null;
  return {
    id: p.id,
    tipe: p.tipe,
    status: p.status,
    dibuat: p.dibuat.toISOString(),
    diputuskan: p.diputuskan ? p.diputuskan.toISOString() : null,
    produk: p.produk,
    cabang: p.batch.cabang,
    hargaLama: p.hargaLama.toString(),
    hargaBaru: p.hargaBaru.toString(),
    pengaju: p.pengaju,
  };
}

function syaratDaftar(sesi: Sesi, filter: FilterPengajuan): Prisma.PengajuanHargaWhereInput {
  const syarat: Prisma.PengajuanHargaWhereInput = {
    tipe: filter.tipe ?? { in: TIPE_HARGA_BATCH },
    batchId: { not: null },
  };
  if (filter.status) syarat.status = filter.status;
  const cabangId = cabangYangDilihat(sesi, filter.cabangId);
  if (cabangId !== undefined) syarat.batch = { cabangId };
  const q = filter.q?.trim();
  if (q) syarat.produk = { OR: [{ nama: { contains: q } }, { kode: { contains: q } }] };
  return syarat;
}

export async function daftarPengajuan(
  sesi: Sesi,
  filter: FilterPengajuan,
  halaman: Halaman,
): Promise<{ data: PengajuanRingkasDto[]; total: number }> {
  const where = syaratDaftar(sesi, filter);
  const [baris, total] = await Promise.all([
    db.pengajuanHarga.findMany({
      where,
      select: pilihRingkas,
      orderBy: [{ dibuat: "desc" }, { id: "desc" }],
      skip: halaman.lewati,
      take: halaman.per,
    }),
    db.pengajuanHarga.count({ where }),
  ]);
  return { data: baris.flatMap((b) => keRingkasDto(b) ?? []), total };
}

/**
 * `menunggu` untuk lencana menu owner dan dashboard; `perStatus` untuk badge tab di /harga.
 * Admin juga boleh memanggilnya, tetapi hanya mendapat angka cabangnya.
 */
export async function ringkasanPengajuan(sesi: Sesi): Promise<RingkasanPengajuanDto> {
  const grup = await db.pengajuanHarga.groupBy({ by: ["status"], where: syaratDaftar(sesi, {}), _count: { _all: true } });
  const perStatus: Record<StatusPengajuan, number> = { menunggu: 0, disetujui: 0, ditolak: 0 };
  for (const g of grup) perStatus[g.status] = g._count._all;
  return { menunggu: perStatus.menunggu, perStatus };
}

const pilihDetail = {
  ...pilihRingkas,
  alasan: true,
  catatanKeputusan: true,
  penyetuju: { select: { id: true, username: true } },
  batch: {
    select: {
      id: true,
      tanggalMasuk: true,
      sisa: true,
      hargaBeli: true,
      hargaJual: true,
      cabang: { select: { id: true, nama: true } },
    },
  },
} satisfies Prisma.PengajuanHargaSelect;

/** Detail untuk owner dan admin cabangnya. Margin persen hanya untuk owner; harga beli tetap untuk admin. */
export async function detailPengajuan(sesi: Sesi, id: number): Promise<PengajuanDetailDto> {
  const p = await db.pengajuanHarga.findUnique({ where: { id }, select: pilihDetail });
  const ringkas = p ? keRingkasDto(p) : null;
  if (!p || !p.batch || !ringkas) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Pengajuan tidak ditemukan.");
  pastikanCabang(sesi, p.batch.cabang.id);

  const hargaLama = p.hargaLama.toNumber();
  const hargaBaru = p.hargaBaru.toNumber();
  const hargaBeli = p.batch.hargaBeli.toNumber();
  const { selisih, selisihPersen } = hitungSelisih(hargaLama, hargaBaru);
  const dto: PengajuanDetailDto = {
    ...ringkas,
    batch: {
      id: p.batch.id,
      tanggalMasuk: p.batch.tanggalMasuk.toISOString(),
      sisa: p.batch.sisa,
      hargaBeli: p.batch.hargaBeli.toString(),
      hargaJualSekarang: p.batch.hargaJual.toString(),
    },
    selisih: String(selisih),
    selisihPersen,
    alasan: p.alasan,
    catatanKeputusan: p.catatanKeputusan,
    penyetuju: p.penyetuju,
  };
  // Margin hanya untuk owner: field-nya tidak ada sama sekali di respons admin.
  if (sesi.peran === "owner") {
    dto.marginLamaPersen = hitungMarginPersen(hargaLama, hargaBeli);
    dto.marginBaruPersen = hitungMarginPersen(hargaBaru, hargaBeli);
  }
  return dto;
}

/** Batch yang masih punya sisa untuk form ajukan, beserta status harganya. Tanpa margin. */
export async function daftarBatchHarga(sesi: Sesi, filter: FilterBatch): Promise<BatchHargaDto[]> {
  const cabangId = cabangYangDilihat(sesi, filter.cabangId);
  const baris = await db.batchStok.findMany({
    where: { produkId: filter.produkId, sisa: { gt: 0 }, ...(cabangId === undefined ? {} : { cabangId }) },
    select: {
      id: true,
      tanggalMasuk: true,
      sisa: true,
      hargaBeli: true,
      hargaJual: true,
      cabang: { select: { id: true, nama: true } },
    },
    orderBy: [{ cabangId: "asc" }, { tanggalMasuk: "asc" }, { id: "asc" }],
  });
  const status = await statusHargaBanyakBatch(baris.map((b) => b.id));
  return baris.map((b) => {
    const harga = status.get(b.id) ?? { status: "berlaku" };
    return {
      id: b.id,
      cabang: b.cabang,
      tanggalMasuk: b.tanggalMasuk.toISOString(),
      sisa: b.sisa,
      hargaBeli: b.hargaBeli.toString(),
      hargaJual: b.hargaJual.toString(),
      statusHarga: harga.status,
      hargaDiajukan: harga.hargaDiajukan,
    };
  });
}
