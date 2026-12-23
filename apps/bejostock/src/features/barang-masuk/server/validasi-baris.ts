/**
 * Muat produk dan satuan yang dipakai baris barang masuk sekaligus, lalu tolak baris yang tidak sah dengan
 * galat per baris (`baris.0.produkId`) supaya form bisa menandai kolomnya. Tanpa "server-only" (dipakai simpan-tx).
 */
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi, type DetailGalat } from "@/lib/api";
import type { BarisBarangMasukInput } from "../tipe";

type Tx = Prisma.TransactionClient;

export type ProdukBaris = {
  id: number;
  nama: string;
  hargaAcuan: number | null;
  /** satuanId → isi (pcs per satuan), hanya satuan yang aktif. */
  isiSatuan: Map<number, number>;
};

const pilihProduk = {
  id: true,
  nama: true,
  aktif: true,
  hargaAcuan: true,
  kategori: { select: { tipe: true } },
  produkSatuan: { select: { satuanId: true, isi: true, aktif: true, satuan: { select: { aktif: true } } } },
} satisfies Prisma.ProdukSelect;

type BarisProduk = Prisma.ProdukGetPayload<{ select: typeof pilihProduk }>;

function keProdukBaris(p: BarisProduk): ProdukBaris {
  const isiSatuan = new Map<number, number>();
  for (const s of p.produkSatuan) {
    if (s.aktif && s.satuan.aktif) isiSatuan.set(s.satuanId, s.isi);
  }
  return { id: p.id, nama: p.nama, hargaAcuan: p.hargaAcuan === null ? null : p.hargaAcuan.toNumber(), isiSatuan };
}

/** Pesan galat untuk satu baris, atau null bila sah. */
function periksaBaris(baris: BarisBarangMasukInput, produk: BarisProduk | undefined): [string, string] | null {
  if (!produk) return ["produkId", "Produk tidak ditemukan"];
  if (!produk.aktif) return ["produkId", "Produk sudah nonaktif"];
  if (produk.kategori.tipe !== "barang") return ["produkId", "Produk jasa tidak punya stok"];

  const satuan = produk.produkSatuan.find((s) => s.satuanId === baris.satuanId);
  if (!satuan) return ["satuanId", "Satuan ini bukan milik produk tersebut"];
  if (!satuan.aktif || !satuan.satuan.aktif) return ["satuanId", "Satuan sudah nonaktif"];
  return null;
}

export async function muatProdukBaris(tx: Tx, baris: BarisBarangMasukInput[]): Promise<Map<number, ProdukBaris>> {
  const daftar = await tx.produk.findMany({
    where: { id: { in: baris.map((b) => b.produkId) } },
    select: pilihProduk,
  });
  const perId = new Map(daftar.map((p) => [p.id, p]));

  const detail: DetailGalat = {};
  baris.forEach((b, i) => {
    const masalah = periksaBaris(b, perId.get(b.produkId));
    if (masalah) detail[`baris.${i}.${masalah[0]}`] = masalah[1];
  });
  if (Object.keys(detail).length > 0) throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", detail);

  return new Map(daftar.map((p) => [p.id, keProdukBaris(p)]));
}
