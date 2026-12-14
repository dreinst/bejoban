import { Prisma, type Prisma as TipePrisma } from "@/generated/prisma/client";
import { evaluasiPeringatan } from "@/features/peringatan/server/evaluasi";
import { kurangiStokFifo, type Pelaku } from "@/features/stok/mutasi";
import { GalatApi } from "@/lib/api";
import { ambilNomorBerikut } from "@/lib/nomor";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { HasilTransaksi, InputTransaksi } from "../tipe";

type Tx = TipePrisma.TransactionClient;
const TOTAL_MAKSIMUM = new Prisma.Decimal("999999999999");

export async function simpanTransaksiTx(
  tx: Tx,
  pelaku: Pelaku,
  cabangId: number,
  input: InputTransaksi,
): Promise<{ hasil: HasilTransaksi; event: EventRealtime[] }> {
  const cabang = await tx.cabang.findUnique({ where: { id: cabangId }, select: { id: true } });
  if (!cabang) throw new GalatApi(422, "VALIDASI", "Cabang tidak ditemukan.");

  const produkId = input.baris.map((b) => b.produkId);
  const produk = await tx.produk.findMany({
    where: { id: { in: produkId } },
    select: { id: true, aktif: true, hargaAcuan: true, kategori: { select: { aktif: true, tipe: true, pakaiStok: true } } },
  });
  if (
    produk.length !== produkId.length ||
    produk.some((p) => !p.aktif || !p.kategori.aktif || (p.kategori.tipe === "barang") !== p.kategori.pakaiStok)
  ) {
    throw new GalatApi(422, "VALIDASI", "Ada produk yang sudah tidak tersedia untuk dijual.");
  }

  const nomor = await ambilNomorBerikut(tx, "TRX", cabangId);
  const transaksi = await tx.transaksi.create({
    data: {
      nomor,
      cabangId,
      penggunaId: pelaku.uid,
      channel: "toko",
      metodeBayar: input.metodeBayar,
      idempotencyKey: input.idempotencyKey,
      total: 0,
    },
    select: { id: true },
  });

  let total = new Prisma.Decimal(0);
  let jumlahBarang = 0;
  let jumlahJasa = 0;
  const produkPerId = new Map(produk.map((p) => [p.id, p]));
  const event: EventRealtime[] = [];
  // Semua jalur stok mengunci produk menurut id agar penjualan serentak tidak saling deadlock.
  for (const baris of [...input.baris].sort((a, b) => a.produkId - b.produkId)) {
    const p = produkPerId.get(baris.produkId)!;
    if (p.kategori.tipe === "jasa") {
      if (!p.hargaAcuan || p.hargaAcuan.lessThanOrEqualTo(0)) throw new GalatApi(422, "VALIDASI", "Ada jasa tanpa harga. Hubungi owner.");
      const subtotal = p.hargaAcuan.mul(baris.jumlah);
      total = total.plus(subtotal);
      if (total.greaterThan(TOTAL_MAKSIMUM)) throw new GalatApi(422, "VALIDASI", "Total transaksi terlalu besar.");
      await tx.detailTransaksi.create({ data: {
        transaksiId: transaksi.id, produkId: baris.produkId, batchId: null, jumlah: baris.jumlah,
        hargaSatuan: p.hargaAcuan, hargaAsli: p.hargaAcuan, diskon: 0, subtotal,
      } });
      jumlahJasa += baris.jumlah;
      continue;
    }
    const potongan = await kurangiStokFifo(tx, pelaku, {
      produkId: baris.produkId,
      cabangId,
      jumlah: baris.jumlah,
      tipe: "jual",
      refId: nomor,
    });
    for (const p of potongan) {
      if (p.harga <= 0) throw new GalatApi(422, "VALIDASI", "Ada batch tanpa harga jual. Hubungi owner.");
      const subtotal = new Prisma.Decimal(p.harga).mul(p.jumlah);
      total = total.plus(subtotal);
      if (total.greaterThan(TOTAL_MAKSIMUM)) throw new GalatApi(422, "VALIDASI", "Total transaksi terlalu besar.");
      await tx.detailTransaksi.create({
        data: {
          transaksiId: transaksi.id,
          produkId: baris.produkId,
          batchId: p.batchId,
          jumlah: p.jumlah,
          hargaSatuan: p.harga,
          hargaAsli: p.harga,
          diskon: 0,
          subtotal,
        },
      });
    }
    jumlahBarang += baris.jumlah;
    const stok = await tx.stokCabang.findUniqueOrThrow({
      where: { produkId_cabangId: { produkId: baris.produkId, cabangId } },
      select: { id: true },
    });
    event.push(...(await evaluasiPeringatan(tx, stok.id)));
  }

  if (!total.equals(input.perkiraanTotal)) {
    throw new GalatApi(409, "KONFLIK", "Harga atau stok berubah. Muat ulang halaman kasir dan susun kembali keranjang.");
  }

  await tx.transaksi.update({ where: { id: transaksi.id }, data: { total } });
  await tx.logAktivitas.create({
    data: {
      penggunaId: pelaku.uid,
      aksi: "transaksi_dibuat",
      entitas: "transaksi",
      detail: { id: transaksi.id, nomor, cabangId, jumlahBarang, jumlahJasa, total: total.toString() },
    },
  });
  return { hasil: { id: transaksi.id, nomor, total: total.toString(), jumlahBarang, jumlahJasa }, event };
}
