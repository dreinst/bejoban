import type { Prisma } from "@/generated/prisma/client";
import type { Sesi } from "@/features/auth/peran";
import { tambahHari } from "@/features/forecasting/hitung";
import { ringkasanRestockTerbaru } from "@/features/forecasting/rekomendasi-terbaru";
import { ambilRekapNota, ambilRingkasanMutasiCabang } from "@/features/laporan/server/query";
import { GalatApi } from "@/lib/api";
import { tanggalWIB } from "@/lib/waktu";

export async function ambilDashboard(tx: Prisma.TransactionClient, sesi: Sesi, sekarang = new Date()) {
  if (sesi.peran !== "owner") throw new GalatApi(403, "DITOLAK", "Dashboard hanya dapat dibuka owner.");

  const hariIni = tanggalWIB(sekarang);
  const awalBulan = `${hariIni.slice(0, 8)}01`;
  const tanggalTren = Array.from({ length: 7 }, (_, indeks) => tambahHari(hariIni, indeks - 6));
  const awalPenjualan = tanggalTren[0] < awalBulan ? tanggalTren[0] : awalBulan;
  const [cabang, nota, mutasi, restock] = await Promise.all([
    tx.cabang.findMany({ orderBy: { id: "asc" }, select: { id: true, nama: true } }),
    ambilRekapNota(tx, { dari: awalPenjualan, sampai: hariIni, kelompok: "harian" }),
    ambilRingkasanMutasiCabang(tx, { dari: awalBulan, sampai: hariIni }),
    ringkasanRestockTerbaru(tx),
  ]);

  const mutasiPerCabang = new Map(mutasi.map((baris) => [baris.cabangId, baris]));
  const penjualanPerHari = new Map(tanggalTren.map((tanggal) => [tanggal, BigInt(0)]));
  const penjualanPerCabang = new Map(cabang.map(({ id }) => [id, { hari: BigInt(0), bulan: BigInt(0) }]));

  for (const baris of nota) {
    const jumlah = BigInt(baris.penjualan);
    const penjualanHari = penjualanPerHari.get(baris.periode);
    if (penjualanHari !== undefined) penjualanPerHari.set(baris.periode, penjualanHari + jumlah);

    const ringkasan = penjualanPerCabang.get(baris.cabangId);
    if (!ringkasan) continue;
    if (baris.periode === hariIni) ringkasan.hari += jumlah;
    if (baris.periode >= awalBulan) ringkasan.bulan += jumlah;
  }

  return {
    awalBulan,
    hariIni,
    cabang: cabang.map((c) => ({
      ...c,
      penjualanHari: penjualanPerCabang.get(c.id)?.hari.toString() ?? "0",
      penjualanBulan: penjualanPerCabang.get(c.id)?.bulan.toString() ?? "0",
      masuk: mutasiPerCabang.get(c.id)?.masuk ?? "0",
      keluar: mutasiPerCabang.get(c.id)?.keluar ?? "0",
    })),
    tren: Array.from(penjualanPerHari, ([tanggal, penjualan]) => ({ tanggal, penjualan: penjualan.toString() })),
    restock,
  };
}

export type Dashboard = Awaited<ReturnType<typeof ambilDashboard>>;
