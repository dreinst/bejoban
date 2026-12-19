import "server-only";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { BarisBatasDto, FilterPeringatan, PeringatanDto, RingkasanPeringatanDto } from "../tipe";
import { bacaDaftarPeringatan, bacaRingkasanPeringatan } from "./baca";

type Halaman = { per: number; lewati: number };

export async function daftarPeringatan(
  sesi: Sesi,
  filter: FilterPeringatan,
  halaman: Halaman,
): Promise<{ data: PeringatanDto[]; total: number }> {
  return bacaDaftarPeringatan(db, sesi, filter, halaman);
}

/** Jumlah peringatan aktif untuk lonceng dan dashboard. Admin hanya mendapat cabangnya. */
export async function ringkasanPeringatan(sesi: Sesi): Promise<RingkasanPeringatanDto> {
  return bacaRingkasanPeringatan(db, sesi);
}

/**
 * Batas disimpan per cabang, tetapi diatur owner sebagai satu angka per produk. Bila suatu saat berbeda
 * antarcabang, yang ditampilkan adalah yang terbesar supaya peringatan tidak terlihat lebih longgar dari aslinya.
 */
function batasProduk(stok: { batasMinimum: number }[]): number {
  return stok.reduce((terbesar, s) => Math.max(terbesar, s.batasMinimum), 0);
}

/** Semua produk barang yang aktif beserta batas dan stok tiap cabang, untuk halaman /peringatan/batas. */
export async function daftarBatas(): Promise<BarisBatasDto[]> {
  const produk = await db.produk.findMany({
    where: { aktif: true, kategori: { tipe: "barang" } },
    select: {
      id: true,
      kode: true,
      nama: true,
      kategori: { select: { id: true, nama: true } },
      stokCabang: {
        select: { cabangId: true, jumlah: true, batasMinimum: true, cabang: { select: { nama: true } } },
        orderBy: { cabangId: "asc" },
      },
    },
    orderBy: { kode: "asc" },
  });
  return produk.map((p) => ({
    produkId: p.id,
    kode: p.kode,
    nama: p.nama,
    kategori: p.kategori,
    batas: batasProduk(p.stokCabang),
    stok: p.stokCabang.map((s) => ({ cabangId: s.cabangId, nama: s.cabang.nama, jumlah: s.jumlah, batas: s.batasMinimum })),
  }));
}
