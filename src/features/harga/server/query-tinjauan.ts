import "server-only";
import { addDays } from "date-fns";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { awalHariWIB } from "@/lib/waktu";
import type { FilterTinjauan, JenisTinjauan, RingkasanTinjauanDto, TinjauanDto } from "../tipe";

type Halaman = { per: number; lewati: number };

/** Tinjauan tidak punya kolom cabang: cabangnya dari transaksi, atau dari asal/tujuan transfer. */
function syaratCabang(cabangId: number): Prisma.TinjauanTransaksiWhereInput {
  return {
    OR: [
      { transaksi: { cabangId } },
      { transfer: { OR: [{ cabangAsalId: cabangId }, { cabangTujuanId: cabangId }] } },
    ],
  };
}

/** Tanggal filter dibaca sebagai hari WIB; `sampai` ikut dihitung sampai akhir harinya. */
function syaratTanggal(filter: FilterTinjauan): Prisma.DateTimeFilter | undefined {
  if (!filter.dari && !filter.sampai) return undefined;
  const syarat: Prisma.DateTimeFilter = {};
  if (filter.dari) syarat.gte = awalHariWIB(filter.dari);
  if (filter.sampai) syarat.lt = addDays(awalHariWIB(filter.sampai), 1);
  return syarat;
}

function syaratDaftar(filter: FilterTinjauan): Prisma.TinjauanTransaksiWhereInput {
  const syarat: Prisma.TinjauanTransaksiWhereInput = {};
  if (filter.status) syarat.status = filter.status;
  if (filter.jenis) syarat.jenis = filter.jenis;
  const dibuat = syaratTanggal(filter);
  if (dibuat) syarat.dibuat = dibuat;
  if (filter.cabangId !== undefined) Object.assign(syarat, syaratCabang(filter.cabangId));
  return syarat;
}

const pilihTinjauan = {
  id: true,
  jenis: true,
  status: true,
  ringkasan: true,
  nilai: true,
  dibuat: true,
  ditinjau: true,
  catatan: true,
  transferId: true,
  peninjau: { select: { id: true, username: true } },
  transaksi: { select: { id: true, nomor: true, status: true } },
} satisfies Prisma.TinjauanTransaksiSelect;

type BarisTinjauan = Prisma.TinjauanTransaksiGetPayload<{ select: typeof pilihTinjauan }>;

function keTinjauanDto(t: BarisTinjauan): TinjauanDto {
  return {
    id: t.id,
    jenis: t.jenis,
    status: t.status,
    ringkasan: t.ringkasan,
    nilai: t.nilai ? t.nilai.toString() : null,
    dibuat: t.dibuat.toISOString(),
    ditinjau: t.ditinjau ? t.ditinjau.toISOString() : null,
    catatan: t.catatan,
    peninjau: t.peninjau,
    // "Nota void" ditampilkan di baris diskon bila transaksinya sudah dibatalkan (PRD Bagian B aturan 4).
    transaksi: t.transaksi ? { id: t.transaksi.id, nomor: t.transaksi.nomor, sudahVoid: t.transaksi.status === "void" } : null,
    transferId: t.transferId,
  };
}

/** Antrean tinjauan owner, terbaru di atas. Belum ditinjau disaring lewat filter status. */
export async function daftarTinjauan(filter: FilterTinjauan, halaman: Halaman): Promise<{ data: TinjauanDto[]; total: number }> {
  const where = syaratDaftar(filter);
  const [baris, total] = await Promise.all([
    db.tinjauanTransaksi.findMany({
      where,
      select: pilihTinjauan,
      orderBy: [{ dibuat: "desc" }, { id: "desc" }],
      skip: halaman.lewati,
      take: halaman.per,
    }),
    db.tinjauanTransaksi.count({ where }),
  ]);
  return { data: baris.map(keTinjauanDto), total };
}

export async function ringkasanTinjauan(): Promise<RingkasanTinjauanDto> {
  const grup = await db.tinjauanTransaksi.groupBy({
    by: ["jenis"],
    where: { status: "belum_ditinjau" },
    _count: { _all: true },
  });
  const perJenis: Record<JenisTinjauan, number> = { diskon: 0, void: 0, susulan: 0, transfer: 0 };
  for (const g of grup) perJenis[g.jenis] = g._count._all;
  const belumDitinjau = Object.values(perJenis).reduce((jumlah, n) => jumlah + n, 0);
  return { belumDitinjau, perJenis };
}
