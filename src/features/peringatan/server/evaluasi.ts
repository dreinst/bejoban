/**
 * Fungsi inti peringatan stok menipis (docs/prd/03-peringatan-stok.md bagian "Fungsi inti").
 *
 * Peringatan dibuat di server, bukan dihitung di browser, supaya semua modul yang mengubah stok atau batas
 * minimum (barang masuk, opname, batas, kasir, void, transfer) menghasilkan keadaan yang sama.
 *
 * Sengaja tanpa "server-only" (sama seperti src/features/stok/mutasi.ts) supaya bisa diuji dengan node:test
 * dan dipakai skrip.
 */
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { EventRealtime, Ruang } from "@/lib/realtime-tipe";

export type KeputusanPeringatan = "buka" | "tutup" | "tetap";

export type InputKeputusan = { jumlah: number; batas: number; adaAktif: boolean };

/**
 * Batas 0 berarti peringatan nonaktif untuk produk itu. Maksimal satu peringatan aktif per produk per cabang,
 * jadi stok yang tetap di bawah batas tidak membuka peringatan kedua.
 */
export function putuskanPeringatan(input: InputKeputusan): KeputusanPeringatan {
  const sudahMenipis = input.batas > 0 && input.jumlah <= input.batas;
  if (sudahMenipis && !input.adaAktif) return "buka";
  if (!sudahMenipis && input.adaAktif) return "tutup";
  return "tetap";
}

type StokDievaluasi = {
  id: number;
  jumlah: number;
  batasMinimum: number;
  produkId: number;
  cabangId: number;
  produk: { nama: string };
};

/**
 * Buka atau tutup peringatan untuk satu baris stok_cabang sesuai jumlah dan batas minimumnya saat ini.
 *
 * WAJIB dipanggil di DALAM transaksi pemanggil, SETELAH baris stok_cabang itu dikunci dengan
 * `SELECT ... FOR UPDATE` dan jumlah atau batasnya diubah. MySQL tidak punya partial unique index, jadi
 * kunci baris itulah yang menjaga agar hanya ada satu peringatan aktif per produk per cabang.
 * Pemanggil memakai opsiTransaksiStok (ReadCommitted) agar status setelah menunggu kunci tidak kedaluwarsa.
 *
 * Event yang dikembalikan dikirim pemanggil dengan `kirimSemua` setelah transaksi commit.
 */
export async function evaluasiPeringatan(
  tx: Prisma.TransactionClient,
  stokCabangId: number,
): Promise<EventRealtime[]> {
  const stok = await tx.stokCabang.findUnique({
    where: { id: stokCabangId },
    select: {
      id: true,
      jumlah: true,
      batasMinimum: true,
      produkId: true,
      cabangId: true,
      produk: { select: { nama: true } },
    },
  });
  if (!stok) {
    throw new GalatApi(404, "TIDAK_DITEMUKAN", `Baris stok cabang ${stokCabangId} tidak ditemukan`);
  }

  const aktif = await tx.peringatanStok.findFirst({
    where: { stokCabangId, status: "aktif" },
    select: { id: true },
  });
  const keputusan = putuskanPeringatan({
    jumlah: stok.jumlah,
    batas: stok.batasMinimum,
    adaAktif: aktif !== null,
  });

  if (keputusan === "buka") return [await bukaPeringatan(tx, stok)];
  if (keputusan === "tutup" && aktif !== null) return [await tutupPeringatan(tx, stok, aktif.id)];
  return [];
}

function ruangPeringatan(cabangId: number): Ruang[] {
  return [`cabang:${cabangId}`, "owner"];
}

async function bukaPeringatan(
  tx: Prisma.TransactionClient,
  stok: StokDievaluasi,
): Promise<EventRealtime<"peringatan:baru">> {
  const baru = await tx.peringatanStok.create({
    data: { stokCabangId: stok.id, jumlahSaatItu: stok.jumlah, status: "aktif" },
    select: { id: true },
  });
  return {
    ruang: ruangPeringatan(stok.cabangId),
    nama: "peringatan:baru",
    data: {
      id: baru.id,
      produkId: stok.produkId,
      nama: stok.produk.nama,
      cabangId: stok.cabangId,
      jumlah: stok.jumlah,
      batas: stok.batasMinimum,
    },
  };
}

async function tutupPeringatan(
  tx: Prisma.TransactionClient,
  stok: StokDievaluasi,
  peringatanId: number,
): Promise<EventRealtime<"peringatan:ditutup">> {
  await tx.peringatanStok.update({
    where: { id: peringatanId },
    data: { status: "ditutup", ditutup: new Date() },
  });
  return {
    ruang: ruangPeringatan(stok.cabangId),
    nama: "peringatan:ditutup",
    data: { id: peringatanId, produkId: stok.produkId, cabangId: stok.cabangId },
  };
}
