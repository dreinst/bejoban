/**
 * Pengajuan harga batch di dalam transaksi pemanggil (docs/prd/04-harga-dan-tinjauan.md Bagian A).
 *
 * Sengaja tanpa "server-only" supaya bisa diuji dengan node:test terhadap MySQL. Aksi API memakai ./aksi.ts yang
 * membungkusnya dengan `db.$transaction`. Event dikembalikan dan dikirim pemanggil setelah commit.
 *
 * Mengubah harga tidak mengubah jumlah stok, jadi tidak lewat `jalankanMutasi`. Yang dikunci hanya baris batch itu
 * (bukan stok_cabang), sehingga urutan kunci kasir (stok_cabang lalu batch) tidak bisa membentuk siklus dengan ini.
 */
import { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type {
  HasilAjukanHarga,
  HasilKeputusan,
  InputAjukanHarga,
  InputKeputusan,
  Keputusan,
  PelakuHarga,
  TipePengajuan,
} from "../tipe";

type Tx = Prisma.TransactionClient;
export type HasilTx<T> = { hasil: T; event: EventRealtime[] };

const TIPE_HARGA_BATCH: TipePengajuan[] = ["restock", "ubah_batch"];

type BatchTerkunci = { id: number; produkId: number; cabangId: number; sisa: number; hargaJual: number };

async function kunciBatch(tx: Tx, batchId: number): Promise<BatchTerkunci> {
  const baris = await tx.$queryRaw<{ id: number; produkId: number; cabangId: number; sisa: number; hargaJual: unknown }[]>`
    SELECT id, produk_id AS produkId, cabang_id AS cabangId, sisa, harga_jual AS hargaJual
    FROM batch_stok
    WHERE id = ${batchId}
    FOR UPDATE`;
  const b = baris[0];
  if (!b) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Batch tidak ditemukan.");
  return {
    id: Number(b.id),
    produkId: Number(b.produkId),
    cabangId: Number(b.cabangId),
    sisa: Number(b.sisa),
    hargaJual: Number(String(b.hargaJual)),
  };
}

function pastikanBatchBolehDiajukan(pelaku: PelakuHarga, batch: BatchTerkunci, hargaBaru: number): void {
  if (pelaku.peran === "admin" && pelaku.cabangId !== batch.cabangId) {
    throw new GalatApi(403, "DITOLAK", "Kamu hanya bisa mengajukan harga batch cabangmu sendiri.");
  }
  if (batch.sisa <= 0) {
    const pesan = "Batch ini sudah habis, harganya tidak bisa diubah";
    throw new GalatApi(422, "VALIDASI", pesan, { batchId: pesan });
  }
  if (batch.hargaJual === hargaBaru) {
    const pesan = "Harga baru sama dengan harga jual batch sekarang";
    throw new GalatApi(422, "VALIDASI", pesan, { hargaBaru: pesan });
  }
}

async function pastikanTidakAdaYangMenunggu(tx: Tx, batchId: number): Promise<void> {
  const menunggu = await tx.pengajuanHarga.findFirst({
    where: { batchId, status: "menunggu", tipe: { in: TIPE_HARGA_BATCH } },
    select: { id: true },
  });
  if (menunggu) {
    throw new GalatApi(409, "KONFLIK", "Batch ini masih punya pengajuan harga yang menunggu keputusan owner.");
  }
}

/** Target event mengikuti tabel kontrak di docs/prd/00-konteks-umum.md bagian 9. */
function eventHargaBerubah(
  batch: { id: number; produkId: number; cabangId: number },
  hargaJual: number,
): EventRealtime<"harga:berubah"> {
  return {
    ruang: [`cabang:${batch.cabangId}`, "owner"],
    nama: "harga:berubah",
    data: { batchId: batch.id, produkId: batch.produkId, hargaJual: String(hargaJual) },
  };
}

/**
 * Admin mengajukan harga baru untuk batch lama cabangnya (status menunggu). Owner memakai jalur yang sama, tetapi
 * harganya langsung berlaku dan tercatat sebagai pengajuan disetujui oleh dirinya sendiri (PRD aturan 1).
 */
export async function ajukanHargaTx(tx: Tx, pelaku: PelakuHarga, input: InputAjukanHarga): Promise<HasilTx<HasilAjukanHarga>> {
  const batch = await kunciBatch(tx, input.batchId);
  pastikanBatchBolehDiajukan(pelaku, batch, input.hargaBaru);
  await pastikanTidakAdaYangMenunggu(tx, batch.id);

  const olehOwner = pelaku.peran === "owner";
  const sekarang = new Date();
  const pengajuan = await tx.pengajuanHarga.create({
    data: {
      tipe: "ubah_batch",
      produkId: batch.produkId,
      batchId: batch.id,
      pengajuId: pelaku.uid,
      hargaLama: batch.hargaJual,
      hargaBaru: input.hargaBaru,
      alasan: input.alasan,
      status: olehOwner ? "disetujui" : "menunggu",
      penyetujuId: olehOwner ? pelaku.uid : null,
      diputuskan: olehOwner ? sekarang : null,
    },
    select: { id: true, status: true, produk: { select: { nama: true } } },
  });
  await tx.logAktivitas.create({
    data: {
      penggunaId: pelaku.uid,
      aksi: olehOwner ? "harga_batch_diubah" : "harga_diajukan",
      entitas: "pengajuan_harga",
      detail: { id: pengajuan.id, batchId: batch.id, hargaLama: String(batch.hargaJual), hargaBaru: String(input.hargaBaru) },
    },
  });

  const hasil = { id: pengajuan.id, status: pengajuan.status };
  if (olehOwner) {
    await tx.batchStok.update({ where: { id: batch.id }, data: { hargaJual: input.hargaBaru } });
    return { hasil, event: [eventHargaBerubah(batch, input.hargaBaru)] };
  }
  const event: EventRealtime<"pengajuan:baru"> = {
    ruang: "owner",
    nama: "pengajuan:baru",
    data: {
      id: pengajuan.id,
      tipe: "ubah_batch",
      produkNama: pengajuan.produk.nama,
      cabangId: batch.cabangId,
      hargaLama: String(batch.hargaJual),
      hargaBaru: String(input.hargaBaru),
      pengaju: pelaku.username,
    },
  };
  return { hasil, event: [event] };
}

/** Tandai pengajuan diputuskan hanya bila masih menunggu, supaya dua klik Setujui tidak sama-sama berhasil. */
async function tandaiDiputuskan(tx: Tx, owner: PelakuHarga, id: number, keputusan: Keputusan, catatan: string | null): Promise<void> {
  const { count } = await tx.pengajuanHarga.updateMany({
    where: { id, status: "menunggu", tipe: { in: TIPE_HARGA_BATCH } },
    data: {
      status: keputusan === "setujui" ? "disetujui" : "ditolak",
      penyetujuId: owner.uid,
      diputuskan: new Date(),
      catatanKeputusan: catatan,
    },
  });
  if (count > 0) return;
  const ada = await tx.pengajuanHarga.findFirst({ where: { id, tipe: { in: TIPE_HARGA_BATCH } }, select: { id: true } });
  if (!ada) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Pengajuan tidak ditemukan.");
  throw new GalatApi(409, "KONFLIK", "Pengajuan sudah diputuskan.");
}

type PengajuanDiputuskan = {
  id: number;
  tipe: TipePengajuan;
  produkId: number;
  batchId: number;
  cabangId: number;
  pengajuId: number;
  hargaLama: number;
  hargaBaru: number;
};

async function bacaPengajuan(tx: Tx, id: number): Promise<PengajuanDiputuskan> {
  const p = await tx.pengajuanHarga.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      tipe: true,
      produkId: true,
      pengajuId: true,
      hargaLama: true,
      hargaBaru: true,
      batch: { select: { id: true, cabangId: true } },
    },
  });
  if (!p.batch || p.tipe === "diskon") {
    throw new GalatApi(409, "KONFLIK", "Pengajuan ini tidak terhubung ke batch.");
  }
  return {
    id: p.id,
    tipe: p.tipe,
    produkId: p.produkId,
    batchId: p.batch.id,
    cabangId: p.batch.cabangId,
    pengajuId: p.pengajuId,
    hargaLama: p.hargaLama.toNumber(),
    hargaBaru: p.hargaBaru.toNumber(),
  };
}

/**
 * Disetujui: harga jual batch itu saja yang berubah. Untuk restock, harga acuan produk ikut berubah dan tercatat di
 * riwayat_harga (PRD aturan 5). Batch lain produk yang sama tidak disentuh.
 */
async function terapkanHargaDisetujui(tx: Tx, p: PengajuanDiputuskan): Promise<EventRealtime[]> {
  await tx.batchStok.update({ where: { id: p.batchId }, data: { hargaJual: p.hargaBaru } });
  const event: EventRealtime[] = [eventHargaBerubah({ id: p.batchId, produkId: p.produkId, cabangId: p.cabangId }, p.hargaBaru)];
  if (p.tipe !== "restock") return event;

  await tx.produk.update({ where: { id: p.produkId }, data: { hargaAcuan: p.hargaBaru } });
  await tx.riwayatHarga.create({ data: { produkId: p.produkId, harga: p.hargaBaru, berlakuMulai: new Date() } });
  event.push({ ruang: "semua", nama: "master:berubah", data: { entitas: "produk", id: p.produkId } });
  return event;
}

/** Owner menyetujui atau menolak. Pengajuan yang sudah diputuskan → 409 "Pengajuan sudah diputuskan". */
export async function putuskanPengajuanTx(
  tx: Tx,
  owner: PelakuHarga,
  id: number,
  keputusan: Keputusan,
  input: InputKeputusan,
): Promise<HasilTx<HasilKeputusan>> {
  const catatan = input.catatan?.trim() || null;
  await tandaiDiputuskan(tx, owner, id, keputusan, catatan);
  const pengajuan = await bacaPengajuan(tx, id);
  const status = keputusan === "setujui" ? "disetujui" : "ditolak";

  const event: EventRealtime[] = keputusan === "setujui" ? await terapkanHargaDisetujui(tx, pengajuan) : [];
  await tx.logAktivitas.create({
    data: {
      penggunaId: owner.uid,
      aksi: keputusan === "setujui" ? "harga_disetujui" : "harga_ditolak",
      entitas: "pengajuan_harga",
      detail: { id, batchId: pengajuan.batchId, hargaLama: String(pengajuan.hargaLama), hargaBaru: String(pengajuan.hargaBaru) },
    },
  });
  event.push({
    ruang: [`pengguna:${pengajuan.pengajuId}`, `cabang:${pengajuan.cabangId}`, "owner"],
    nama: "pengajuan:diputuskan",
    data: { id, status, hargaBaru: String(pengajuan.hargaBaru) },
  });
  return { hasil: { id, status }, event };
}
