/**
 * Simpan massal batas minimum (docs/prd/03-peringatan-stok.md bagian "Batas minimum").
 *
 * Sengaja tanpa "server-only" (seperti evaluasi.ts) supaya bisa diuji dengan node:test terhadap MySQL.
 * Aksi server memakai `simpanBatasMinimum` di ./aksi.ts yang membungkusnya dengan transaksi dan log.
 */
import { Prisma } from "@/generated/prisma/client";
import { GalatApi, type DetailGalat } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { HasilSimpanBatas, InputBatas } from "../tipe";
import { evaluasiPeringatan } from "./evaluasi";

export type HasilSimpanBatasTx = { hasil: HasilSimpanBatas; event: EventRealtime[] };

type BarisStokTerkunci = { id: number; produkId: number; batasMinimum: number };

/** Hanya produk barang yang punya stok_cabang; produk jasa atau yang tidak ada ditolak per baris. */
async function pastikanProdukBarang(tx: Prisma.TransactionClient, input: InputBatas[]): Promise<void> {
  const produk = await tx.produk.findMany({
    where: { id: { in: input.map((b) => b.produkId) } },
    select: { id: true, kategori: { select: { tipe: true } }, stokCabang: { select: { id: true }, take: 1 } },
  });
  const peta = new Map(produk.map((p) => [p.id, p]));
  const detail: DetailGalat = {};
  input.forEach((b, i) => {
    const p = peta.get(b.produkId);
    if (!p) detail[`${i}.produkId`] = "Produk tidak ditemukan";
    else if (p.kategori.tipe !== "barang") detail[`${i}.produkId`] = "Produk jasa tidak memakai batas minimum";
    else if (p.stokCabang.length === 0) detail[`${i}.produkId`] = "Produk belum punya data stok cabang";
  });
  if (Object.keys(detail).length === 0) return;
  throw new GalatApi(422, "VALIDASI", "Sebagian produk tidak bisa diberi batas minimum.", detail);
}

/**
 * Kunci semua baris stok_cabang produk-produk ini, urut produk lalu cabang, sama seperti urutan barang masuk,
 * supaya dua transaksi yang menyentuh produk yang sama tidak saling tunggu.
 */
async function kunciBarisStok(tx: Prisma.TransactionClient, produkId: number[]): Promise<BarisStokTerkunci[]> {
  const baris = await tx.$queryRaw<BarisStokTerkunci[]>`
    SELECT id, produk_id AS produkId, batas_minimum AS batasMinimum
    FROM stok_cabang
    WHERE produk_id IN (${Prisma.join(produkId)})
    ORDER BY produk_id, cabang_id
    FOR UPDATE`;
  return baris.map((b) => ({ id: Number(b.id), produkId: Number(b.produkId), batasMinimum: Number(b.batasMinimum) }));
}

/**
 * Satu angka batas per produk disimpan ke semua cabangnya. Hanya baris yang berubah yang ditulis dan dievaluasi,
 * sehingga batas yang dikirim ulang tanpa perubahan tidak membuka atau menutup peringatan.
 * Wajib dipanggil di dalam transaksi; event dikirim pemanggil setelah commit.
 */
export async function simpanBatasTx(tx: Prisma.TransactionClient, input: InputBatas[]): Promise<HasilSimpanBatasTx> {
  await pastikanProdukBarang(tx, input);
  const batasBaru = new Map(input.map((b) => [b.produkId, b.batas]));
  const baris = await kunciBarisStok(tx, [...batasBaru.keys()]);

  const event: EventRealtime[] = [];
  const produkDiubah = new Set<number>();
  for (const b of baris) {
    const batas = batasBaru.get(b.produkId);
    if (batas === undefined || batas === b.batasMinimum) continue;
    await tx.stokCabang.update({ where: { id: b.id }, data: { batasMinimum: batas } });
    event.push(...(await evaluasiPeringatan(tx, b.id)));
    produkDiubah.add(b.produkId);
  }
  return { hasil: { jumlahDiubah: produkDiubah.size }, event };
}
