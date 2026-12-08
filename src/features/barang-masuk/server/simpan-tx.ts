/**
 * Inti penyimpanan dokumen barang masuk di dalam transaksi pemanggil (docs/prd/02-barang-masuk.md "Urutan simpan").
 * Dipakai aksi API (lewat `jalankanMutasi`) dan tes database, jadi sengaja tanpa "server-only".
 *
 * Perubahan stok selalu lewat `tambahStokBatch` milik Andrew: fungsi itu mengunci stok_cabang dan batch,
 * mengecek invarian, membuat batch, dan menulis buku_stok.
 */
import type { Prisma } from "@/generated/prisma/client";
import { evaluasiPeringatan } from "@/features/peringatan/server/evaluasi";
import { tambahStokBatch, type Pelaku } from "@/features/stok/mutasi";
import { GalatApi } from "@/lib/api";
import { ambilNomorBerikut } from "@/lib/nomor";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { BarangMasukTersimpanDto, BarisBarangMasukInput, BarisTersimpanDto, JenisPemasok } from "../tipe";
import { hitungBaris, putuskanHargaBatch, type KeputusanHargaBatch } from "./hitung";
import { muatProdukBaris, type ProdukBaris } from "./validasi-baris";

type Tx = Prisma.TransactionClient;

export type PelakuBarangMasuk = Pelaku & { username: string };

export type DataBarangMasuk = {
  cabangId: number;
  pemasok: string;
  jenisPemasok: JenisPemasok;
  tanggalPesan: Date | null;
  tanggalTerima: Date;
  baris: BarisBarangMasukInput[];
};

export type HasilSimpanTx = { hasil: BarangMasukTersimpanDto; event: EventRealtime[] };

type KonteksDokumen = {
  tx: Tx;
  pelaku: PelakuBarangMasuk;
  barangMasukId: number;
  nomor: string;
  cabangId: number;
  tanggalTerima: Date;
};

type HasilBarisTx = { hasil: BarisTersimpanDto; event: EventRealtime[] };

export async function simpanBarangMasukTx(
  tx: Tx,
  pelaku: PelakuBarangMasuk,
  data: DataBarangMasuk,
): Promise<HasilSimpanTx> {
  await pastikanCabangAda(tx, data.cabangId);
  const produk = await muatProdukBaris(tx, data.baris);
  const konteks = await buatDokumen(tx, pelaku, data);

  // Diproses urut produkId supaya dua dokumen dengan produk yang sama mengunci baris stok dalam urutan yang
  // sama dan tidak saling menunggu (deadlock).
  const urut = [...data.baris].sort((a, b) => a.produkId - b.produkId);
  const hasilPerProduk = new Map<number, BarisTersimpanDto>();
  const event: EventRealtime[] = [];
  for (const baris of urut) {
    const hasilBaris = await simpanBaris(konteks, baris, ambilProduk(produk, baris.produkId));
    hasilPerProduk.set(baris.produkId, hasilBaris.hasil);
    event.push(...hasilBaris.event);
  }

  const { barangMasukId: id, nomor } = konteks;
  await tx.logAktivitas.create({
    data: {
      penggunaId: pelaku.uid,
      aksi: "barang_masuk_dibuat",
      entitas: "barang_masuk",
      detail: { id, nomor, cabangId: data.cabangId, jumlahBaris: data.baris.length },
    },
  });
  event.unshift(eventBarangMasukBaru(id, nomor, data.cabangId, data.baris.length));

  // Respons mengikuti urutan baris yang dikirim pengguna, bukan urutan pemrosesan.
  const baris = data.baris.flatMap((b) => hasilPerProduk.get(b.produkId) ?? []);
  return { hasil: { id, nomor, baris }, event };
}

/** Nomor dari server lalu header dokumen. Nomor ikut batal bila transaksinya gagal. */
async function buatDokumen(tx: Tx, pelaku: PelakuBarangMasuk, data: DataBarangMasuk): Promise<KonteksDokumen> {
  const nomor = await ambilNomorBerikut(tx, "BM", data.cabangId);
  const dokumen = await tx.barangMasuk.create({
    data: {
      nomorPenerimaan: nomor,
      pemasok: data.pemasok,
      jenisPemasok: data.jenisPemasok,
      penggunaId: pelaku.uid,
      tanggalPesan: data.tanggalPesan,
      tanggalTerima: data.tanggalTerima,
    },
    select: { id: true },
  });
  return {
    tx,
    pelaku,
    barangMasukId: dokumen.id,
    nomor,
    cabangId: data.cabangId,
    tanggalTerima: data.tanggalTerima,
  };
}

async function pastikanCabangAda(tx: Tx, cabangId: number): Promise<void> {
  const cabang = await tx.cabang.findUnique({ where: { id: cabangId }, select: { id: true } });
  if (cabang) return;
  throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", { cabangId: "Cabang tidak ditemukan" });
}

function ambilProduk(daftar: Map<number, ProdukBaris>, produkId: number): ProdukBaris {
  const produk = daftar.get(produkId);
  if (!produk) throw new GalatApi(500, "GALAT", `Produk ${produkId} tidak termuat`);
  return produk;
}

function eventBarangMasukBaru(
  id: number,
  nomor: string,
  cabangId: number,
  jumlahBaris: number,
): EventRealtime<"barang-masuk:baru"> {
  return {
    ruang: [`cabang:${cabangId}`, "owner"],
    nama: "barang-masuk:baru",
    data: { id, nomor, cabangId, jumlahBaris },
  };
}

function isiSatuan(produk: ProdukBaris, satuanId: number): number {
  const isi = produk.isiSatuan.get(satuanId);
  if (isi === undefined) throw new GalatApi(500, "GALAT", `Satuan ${satuanId} produk ${produk.id} tidak termuat`);
  return isi;
}

/** Simpan satu baris: detail, batch dan stok, aturan harga, lalu peringatan stok. */
async function simpanBaris(k: KonteksDokumen, baris: BarisBarangMasukInput, produk: ProdukBaris): Promise<HasilBarisTx> {
  const isi = isiSatuan(produk, baris.satuanId);
  const { jumlahPcs, hargaBeliPcs } = hitungBaris({ jumlah: baris.jumlah, isi, hargaBeliSatuan: baris.hargaBeliSatuan });
  const harga = putuskanHargaBatch({ hargaJual: baris.hargaJual, hargaAcuan: produk.hargaAcuan, peran: k.pelaku.peran });

  const detail = await k.tx.detailBarangMasuk.create({
    data: {
      barangMasukId: k.barangMasukId,
      produkId: produk.id,
      cabangId: k.cabangId,
      jumlah: jumlahPcs,
      hargaBeli: hargaBeliPcs,
      hargaJual: baris.hargaJual,
      satuanId: baris.satuanId,
      jumlahSatuan: baris.jumlah,
      isiSatuan: isi,
      hargaBeliSatuan: baris.hargaBeliSatuan,
    },
    select: { id: true },
  });
  const stokCabangId = await siapkanBarisStok(k.tx, produk.id, k.cabangId);
  const { batchId } = await tambahStokBatch(k.tx, k.pelaku, {
    detailBarangMasukId: detail.id,
    produkId: produk.id,
    cabangId: k.cabangId,
    jumlah: jumlahPcs,
    hargaBeli: hargaBeliPcs,
    hargaJual: harga.hargaBatch,
    tanggalMasuk: k.tanggalTerima,
    refId: k.nomor,
  });

  const hasilHarga = await terapkanAturanHarga(k, produk, batchId, baris, harga);
  const peringatan = await evaluasiPeringatan(k.tx, stokCabangId);
  return {
    hasil: { produkId: produk.id, jumlahPcs, hargaBeliPcs: String(hargaBeliPcs), ...hasilHarga.hasil },
    event: [...hasilHarga.event, ...peringatan],
  };
}

type HasilHarga = {
  hasil: Pick<BarisTersimpanDto, "hargaJualBatch" | "statusHarga" | "pengajuanId">;
  event: EventRealtime[];
};

async function terapkanAturanHarga(
  k: KonteksDokumen,
  produk: ProdukBaris,
  batchId: number,
  baris: BarisBarangMasukInput,
  harga: KeputusanHargaBatch,
): Promise<HasilHarga> {
  const hargaJualBatch = String(harga.hargaBatch);
  if (harga.buatPengajuan) {
    const event = await ajukanHargaBaru(k, produk, batchId, baris);
    return { hasil: { hargaJualBatch, statusHarga: "menunggu", pengajuanId: event.data.id }, event: [event] };
  }
  if (harga.ubahAcuan) {
    const event = await ubahHargaAcuan(k.tx, produk.id, baris.hargaJual);
    return { hasil: { hargaJualBatch, statusHarga: "berlaku" }, event: [event] };
  }
  return { hasil: { hargaJualBatch, statusHarga: "berlaku" }, event: [] };
}

/**
 * Pastikan baris stok_cabang ada sebelum `tambahStokBatch`, karena fungsi itu membuat baris baru dengan
 * batas minimum 0. Produk lama yang belum pernah ada di cabang ini mengikuti batas cabang lain (PRD 02 langkah 4.3).
 * Membuat baris dengan jumlah 0 tidak mengubah stok, jadi tidak perlu buku_stok.
 */
export async function siapkanBarisStok(tx: Tx, produkId: number, cabangId: number): Promise<number> {
  const ada = await tx.stokCabang.findUnique({
    where: { produkId_cabangId: { produkId, cabangId } },
    select: { id: true },
  });
  if (ada) return ada.id;

  const cabangLain = await tx.stokCabang.findFirst({
    where: { produkId },
    select: { batasMinimum: true },
    orderBy: { batasMinimum: "desc" },
  });
  const baru = await tx.stokCabang.create({
    data: { produkId, cabangId, jumlah: 0, batasMinimum: cabangLain?.batasMinimum ?? 0 },
    select: { id: true },
  });
  return baru.id;
}

async function ajukanHargaBaru(
  k: KonteksDokumen,
  produk: ProdukBaris,
  batchId: number,
  baris: BarisBarangMasukInput,
): Promise<EventRealtime<"pengajuan:baru">> {
  // Tanpa harga acuan, harga lama = harga baru (kolom wajib); owner mengisi acuan saat menyetujui.
  const hargaLama = produk.hargaAcuan ?? baris.hargaJual;
  const alasan = baris.alasanHarga?.trim() || `Harga baru dari ${k.nomor}`;
  const pengajuan = await k.tx.pengajuanHarga.create({
    data: {
      tipe: "restock",
      produkId: produk.id,
      batchId,
      pengajuId: k.pelaku.uid,
      hargaLama,
      hargaBaru: baris.hargaJual,
      alasan,
      status: "menunggu",
    },
    select: { id: true },
  });
  return {
    ruang: "owner",
    nama: "pengajuan:baru",
    data: {
      id: pengajuan.id,
      tipe: "restock",
      produkNama: produk.nama,
      cabangId: k.cabangId,
      hargaLama: String(hargaLama),
      hargaBaru: String(baris.hargaJual),
      pengaju: k.pelaku.username,
    },
  };
}

async function ubahHargaAcuan(tx: Tx, produkId: number, harga: number): Promise<EventRealtime<"master:berubah">> {
  await tx.produk.update({ where: { id: produkId }, data: { hargaAcuan: harga } });
  await tx.riwayatHarga.create({ data: { produkId, harga, berlakuMulai: new Date() } });
  return { ruang: "semua", nama: "master:berubah", data: { entitas: "produk", id: produkId } };
}
