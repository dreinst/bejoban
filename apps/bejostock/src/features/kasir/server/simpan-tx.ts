import { Prisma, type Prisma as TipePrisma } from "@/generated/prisma/client";
import { evaluasiPeringatan } from "@/features/peringatan/server/evaluasi";
import { catatUntukDitinjau } from "@/features/harga/server/tinjauan";
import { kurangiStokFifo, type Pelaku } from "@/features/stok/mutasi";
import { GalatApi, validasi } from "@/lib/api";
import { ambilNomorBerikut } from "@/lib/nomor";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { HasilTransaksi, InputTransaksi } from "../tipe";
import { bagiDiskon, hitungDiskonNota, PESAN_DISKON_TIDAK_VALID } from "../diskon";
import { sidikPermintaan } from "./permintaan";
import { skemaNotaSusulan } from "../skema";

type Tx = TipePrisma.TransactionClient;
const TOTAL_MAKSIMUM = new Prisma.Decimal("999999999999");

export async function simpanTransaksiTx(
  tx: Tx,
  pelaku: Pelaku,
  cabangId: number,
  input: InputTransaksi,
): Promise<{ hasil: HasilTransaksi; event: EventRealtime[] }> {
  const susulan = input.susulan ? validasi(skemaNotaSusulan, input.susulan) : undefined;
  const waktuNota = susulan ? new Date(susulan.waktuTransaksi) : undefined;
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

  const nomor = await ambilNomorBerikut(tx, "TRX", cabangId, waktuNota);
  const transaksi = await tx.transaksi.create({
    data: {
      nomor,
      cabangId,
      penggunaId: pelaku.uid,
      channel: "toko",
      metodeBayar: input.metodeBayar,
      idempotencyKey: input.idempotencyKey,
      total: 0,
      ...(susulan ? { nomorManual: susulan.nomorManual, alasanSusulan: susulan.alasan, waktuTransaksi: waktuNota, dicatatPada: new Date() } : {}),
    },
    select: { id: true },
  });

  let total = new Prisma.Decimal(0);
  let jumlahBarang = 0;
  let jumlahJasa = 0;
  const produkPerId = new Map(produk.map((p) => [p.id, p]));
  const event: EventRealtime[] = [];
  const detailNota: { id: number; subtotal: string }[] = [];
  // Semua jalur stok mengunci produk menurut id agar penjualan serentak tidak saling deadlock.
  for (const baris of [...input.baris].sort((a, b) => a.produkId - b.produkId)) {
    const p = produkPerId.get(baris.produkId)!;
    if (p.kategori.tipe === "jasa") {
      if (!p.hargaAcuan || p.hargaAcuan.lessThanOrEqualTo(0)) throw new GalatApi(422, "VALIDASI", "Ada jasa tanpa harga. Hubungi owner.");
      const subtotal = p.hargaAcuan.mul(baris.jumlah);
      total = total.plus(subtotal);
      if (total.greaterThan(TOTAL_MAKSIMUM)) throw new GalatApi(422, "VALIDASI", "Total transaksi terlalu besar.");
      const detail = await tx.detailTransaksi.create({ data: {
        transaksiId: transaksi.id, produkId: baris.produkId, batchId: null, jumlah: baris.jumlah,
        hargaSatuan: p.hargaAcuan, hargaAsli: p.hargaAcuan, diskon: 0, subtotal,
      }, select: { id: true } });
      detailNota.push({ id: detail.id, subtotal: subtotal.toString() });
      jumlahJasa += baris.jumlah;
      continue;
    }
    const potongan = await kurangiStokFifo(tx, pelaku, {
      produkId: baris.produkId,
      cabangId,
      jumlah: baris.jumlah,
      tipe: "jual",
      refId: nomor,
      pada: waktuNota,
    });
    for (const p of potongan) {
      if (p.harga <= 0) throw new GalatApi(422, "VALIDASI", "Ada batch tanpa harga jual. Hubungi owner.");
      const subtotal = new Prisma.Decimal(p.harga).mul(p.jumlah);
      total = total.plus(subtotal);
      if (total.greaterThan(TOTAL_MAKSIMUM)) throw new GalatApi(422, "VALIDASI", "Total transaksi terlalu besar.");
      const detail = await tx.detailTransaksi.create({
        data: {
          transaksiId: transaksi.id,
          produkId: baris.produkId,
          batchId: p.batchId,
          jumlah: p.jumlah,
          hargaSatuan: p.harga,
          hargaAsli: p.harga,
          diskon: 0,
          subtotal,
        }, select: { id: true },
      });
      detailNota.push({ id: detail.id, subtotal: subtotal.toString() });
    }
    jumlahBarang += baris.jumlah;
    const stok = await tx.stokCabang.findUniqueOrThrow({
      where: { produkId_cabangId: { produkId: baris.produkId, cabangId } },
      select: { id: true },
    });
    event.push(...(await evaluasiPeringatan(tx, stok.id)));
  }

  const potongan = hitungDiskonNota(total.toString(), input.diskon);
  if (!potongan) throw new GalatApi(422, "VALIDASI", PESAN_DISKON_TIDAK_VALID);
  if (BigInt(potongan.diskon) > BigInt(0) && !input.diskon?.alasan.trim()) throw new GalatApi(422, "VALIDASI", "Alasan diskon wajib diisi.");
  if (potongan.total !== input.perkiraanTotal) {
    throw new GalatApi(409, "KONFLIK", "Harga atau stok berubah.", {
      perkiraanTotal: "Perbarui harga keranjang lalu periksa totalnya sebelum menyimpan kembali.",
    });
  }

  if (BigInt(potongan.diskon) > BigInt(0)) {
    const bagian = bagiDiskon(detailNota.map((d) => d.subtotal), potongan.diskon);
    for (let i = 0; i < detailNota.length; i++) {
      if (bagian[i] === "0") continue;
      await tx.detailTransaksi.update({ where: { id: detailNota[i].id }, data: {
        diskon: bagian[i], subtotal: (BigInt(detailNota[i].subtotal) - BigInt(bagian[i])).toString(),
      } });
    }
    event.push(...await catatUntukDitinjau(tx, { jenis: "diskon", transaksiId: transaksi.id, nilai: new Prisma.Decimal(potongan.diskon), ringkasan: `Diskon ${nomor}: Rp${potongan.diskon}. ${input.diskon!.alasan.trim()}` }));
  }
  await tx.transaksi.update({ where: { id: transaksi.id }, data: { total: potongan.total } });
  if (susulan) event.push(...await catatUntukDitinjau(tx, { jenis: "susulan", transaksiId: transaksi.id, nilai: new Prisma.Decimal(potongan.total), ringkasan: `Susulan ${nomor} (${susulan.nomorManual}): ${susulan.alasan}` }));
  await tx.logAktivitas.create({
    data: {
      penggunaId: pelaku.uid,
      aksi: "transaksi_dibuat",
      entitas: "transaksi",
      detail: { id: transaksi.id, nomor, cabangId, jumlahBarang, jumlahJasa, subtotal: total.toString(), diskon: potongan.diskon, total: potongan.total, sidikInput: sidikPermintaan(cabangId, input) },
    },
  });
  return { hasil: { id: transaksi.id, nomor, subtotal: total.toString(), ...potongan, jumlahBarang, jumlahJasa }, event };
}
