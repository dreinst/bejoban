import "server-only";
import { addDays } from "date-fns";
import { namaTampil } from "@/features/auth/peran";
import { statusHargaBanyakBatch } from "@/features/harga/server/harga-batch";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import { awalHariWIB, tanggalWIB } from "@/lib/waktu";
import type {
  BarangMasukRingkasDto,
  BarisDetailBarangMasukDto,
  DetailBarangMasukDto,
  FilterBarangMasuk,
} from "../tipe";

type Halaman = { per: number; lewati: number };

/** Admin hanya melihat cabangnya; owner boleh menyaring cabang mana pun. */
function cabangYangDilihat(sesi: Pick<Sesi, "peran" | "cabangId">, cabangIdFilter?: number): number | undefined {
  if (sesi.peran === "admin") return sesi.cabangId ?? undefined;
  return cabangIdFilter;
}

function syaratTanggal(filter: FilterBarangMasuk): Prisma.DateTimeFilter | undefined {
  if (!filter.dari && !filter.sampai) return undefined;
  const syarat: Prisma.DateTimeFilter = {};
  if (filter.dari) syarat.gte = awalHariWIB(filter.dari);
  // "Sampai" mencakup seluruh hari itu dalam WIB.
  if (filter.sampai) syarat.lt = addDays(awalHariWIB(filter.sampai), 1);
  return syarat;
}

function syaratDaftar(sesi: Sesi, filter: FilterBarangMasuk): Prisma.BarangMasukWhereInput {
  const syarat: Prisma.BarangMasukWhereInput = {};
  const cabangId = cabangYangDilihat(sesi, filter.cabangId);
  // Satu dokumen satu cabang, dan cabangnya tercatat di baris detail.
  const syaratDetail: Prisma.DetailBarangMasukWhereInput = {};
  if (cabangId !== undefined) syaratDetail.cabangId = cabangId;
  if (filter.produkId !== undefined) syaratDetail.produkId = filter.produkId;
  if (Object.keys(syaratDetail).length > 0) syarat.detail = { some: syaratDetail };

  const tanggal = syaratTanggal(filter);
  if (tanggal) syarat.tanggalTerima = tanggal;
  if (filter.pemasok) syarat.pemasok = { contains: filter.pemasok };
  return syarat;
}

const pilihRingkas = {
  id: true,
  nomorPenerimaan: true,
  tanggalTerima: true,
  pemasok: true,
  jenisPemasok: true,
  pengguna: { select: { username: true, nama: true } },
  detail: { select: { jumlah: true, cabang: { select: { id: true, nama: true } } } },
} satisfies Prisma.BarangMasukSelect;

type BarisRingkas = Prisma.BarangMasukGetPayload<{ select: typeof pilihRingkas }>;

function keRingkasDto(b: BarisRingkas): BarangMasukRingkasDto {
  return {
    id: b.id,
    nomor: b.nomorPenerimaan,
    tanggalTerima: b.tanggalTerima.toISOString(),
    cabang: b.detail[0]?.cabang ?? null,
    pemasok: b.pemasok,
    jenisPemasok: b.jenisPemasok,
    pencatat: namaTampil(b.pengguna),
    jumlahBaris: b.detail.length,
    totalPcs: b.detail.reduce((total, d) => total + d.jumlah, 0),
  };
}

export async function daftarBarangMasuk(
  sesi: Sesi,
  filter: FilterBarangMasuk,
  halaman: Halaman,
): Promise<{ data: BarangMasukRingkasDto[]; total: number }> {
  const where = syaratDaftar(sesi, filter);
  const [baris, total] = await Promise.all([
    db.barangMasuk.findMany({
      where,
      select: pilihRingkas,
      orderBy: [{ tanggalTerima: "desc" }, { id: "desc" }],
      skip: halaman.lewati,
      take: halaman.per,
    }),
    db.barangMasuk.count({ where }),
  ]);
  return { data: baris.map(keRingkasDto), total };
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

const pilihDetail = {
  ...pilihRingkas,
  tanggalPesan: true,
  detail: {
    select: {
      id: true,
      jumlah: true,
      hargaBeli: true,
      hargaJual: true,
      jumlahSatuan: true,
      isiSatuan: true,
      hargaBeliSatuan: true,
      cabang: { select: { id: true, nama: true } },
      produk: { select: { id: true, kode: true, nama: true } },
      satuan: { select: { nama: true } },
      batch: { select: { id: true, hargaJual: true, sisa: true }, take: 1 },
    },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.BarangMasukSelect;

type BarisDetail = Prisma.BarangMasukGetPayload<{ select: typeof pilihDetail }>["detail"][number];

function keBarisDetailDto(
  d: BarisDetail,
  status: Awaited<ReturnType<typeof statusHargaBanyakBatch>>,
): BarisDetailBarangMasukDto {
  const batch = d.batch[0];
  const harga = batch ? (status.get(batch.id) ?? { status: "berlaku" as const }) : null;
  return {
    id: d.id,
    produk: d.produk,
    satuan: d.satuan.nama,
    jumlahSatuan: d.jumlahSatuan,
    isiSatuan: d.isiSatuan,
    jumlahPcs: d.jumlah,
    hargaBeliSatuan: d.hargaBeliSatuan.toString(),
    hargaBeliPcs: d.hargaBeli.toString(),
    hargaJualInput: d.hargaJual.toString(),
    batch:
      batch && harga
        ? {
            id: batch.id,
            hargaJual: batch.hargaJual.toString(),
            sisa: batch.sisa,
            statusHarga: harga.status,
            hargaDiajukan: harga.hargaDiajukan,
          }
        : null,
  };
}

export async function detailBarangMasuk(sesi: Sesi, id: number): Promise<DetailBarangMasukDto> {
  const dokumen = await db.barangMasuk.findUnique({ where: { id }, select: pilihDetail });
  const tidakAda = new GalatApi(404, "TIDAK_DITEMUKAN", "Dokumen barang masuk tidak ditemukan.");
  if (!dokumen) throw tidakAda;

  const cabang = dokumen.detail[0]?.cabang ?? null;
  // Dokumen cabang lain dianggap tidak ada bagi admin, supaya keberadaannya tidak bocor.
  if (sesi.peran === "admin" && cabang?.id !== sesi.cabangId) throw tidakAda;

  const batchId = dokumen.detail.flatMap((d) => d.batch.map((b) => b.id));
  const status = await statusHargaBanyakBatch(batchId);
  return {
    id: dokumen.id,
    nomor: dokumen.nomorPenerimaan,
    tanggalTerima: dokumen.tanggalTerima.toISOString(),
    tanggalPesan: dokumen.tanggalPesan ? tanggalWIB(dokumen.tanggalPesan) : null,
    cabang,
    pemasok: dokumen.pemasok,
    jenisPemasok: dokumen.jenisPemasok,
    pencatat: namaTampil(dokumen.pengguna),
    baris: dokumen.detail.map((d) => keBarisDetailDto(d, status)),
  };
}
