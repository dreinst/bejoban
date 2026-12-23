/**
 * Mesin perubahan stok bersama, dipindahkan dari kasir Bejo Ban dan disesuaikan ke skema Asah (MySQL).
 * Kasir, barang masuk, opname, dan transfer memanggil fungsi di sini di dalam `db.$transaction`, supaya:
 * - stok_cabang.jumlah selalu sama dengan total batch_stok.sisa (dicek sebelum mengubah);
 * - setiap perubahan tercatat di buku_stok (sumber riwayat mutasi dan siaran real-time);
 * - admin cabang tidak bisa mengubah stok cabang lain, apa pun yang dikirim dari browser.
 *
 * Urutan kunci di semua jalur supaya dua transaksi tidak saling tunggu:
 * 1. baris stok_cabang (FOR UPDATE), 2. baris batch_stok produk dan cabang itu (FOR UPDATE, urut FIFO).
 *
 * Berkas ini sengaja tanpa "server-only" supaya bisa dipakai seed dan skrip. Untuk aksi server, pakai
 * `jalankanMutasi` di ./jalankan.ts yang sekaligus memicu siaran.
 */
import { Prisma } from "@/generated/prisma/client";
import { bolehUbahStokCabang, type Sesi } from "@/features/auth/peran";
import { cekInvarian, GalatStok, pecahFifo, type Potongan } from "./fifo";

export type Tx = Prisma.TransactionClient;
export type Pelaku = Pick<Sesi, "uid" | "peran" | "cabangId">;

// Mutasi membaca status peringatan terbaru sesudah menunggu kunci stok, tanpa snapshot lama atau kunci gap tambahan.
export const opsiTransaksiStok = { isolationLevel: "ReadCommitted" } as const;

export class GalatAksesCabang extends GalatStok {
  constructor() {
    super("Admin cabang hanya boleh mengubah stok cabangnya sendiri");
    this.name = "GalatAksesCabang";
  }
}

function pastikanBoleh(pelaku: Pelaku, cabangId: number) {
  if (!bolehUbahStokCabang(pelaku, cabangId)) throw new GalatAksesCabang();
}

async function kunciStokCabang(tx: Tx, produkId: number, cabangId: number) {
  const baris = await tx.$queryRaw<{ id: number; jumlah: number }[]>`
    SELECT id, jumlah FROM stok_cabang WHERE produk_id = ${produkId} AND cabang_id = ${cabangId} FOR UPDATE`;
  return baris[0] ? { id: Number(baris[0].id), jumlah: Number(baris[0].jumlah) } : null;
}

async function kunciBatch(tx: Tx, produkId: number, cabangId: number, batchAsal: number[] = []) {
  // Invarian membutuhkan semua sisa aktif. Saat void, ikutkan batch asal meskipun sudah habis;
  // ratusan batch historis kosong yang tidak terkait nota tidak perlu ikut dikunci/dimuat.
  const syaratBatch = batchAsal.length
    ? Prisma.sql`(sisa > 0 OR id IN (${Prisma.join(batchAsal)}))`
    : Prisma.sql`sisa > 0`;
  const baris = await tx.$queryRaw<
    { id: number; sisa: number; hargaJual: unknown; tanggalMasuk: Date; jumlahAwal: number }[]
  >`
    SELECT id, sisa, harga_jual AS hargaJual, tanggal_masuk AS tanggalMasuk, jumlah_awal AS jumlahAwal
    FROM batch_stok
    WHERE produk_id = ${produkId} AND cabang_id = ${cabangId} AND ${syaratBatch}
    ORDER BY tanggal_masuk, id
    FOR UPDATE`;
  return baris.map((b) => ({
    id: Number(b.id),
    sisa: Number(b.sisa),
    hargaJual: Number(b.hargaJual),
    tanggalMasuk: new Date(b.tanggalMasuk),
    jumlahAwal: Number(b.jumlahAwal),
  }));
}

export type KurangiStok = {
  produkId: number;
  cabangId: number;
  jumlah: number;
  tipe: "jual" | "transfer" | "opname";
  /** Nomor dokumen sumber, misalnya nomor transaksi. Tampil di riwayat mutasi. */
  refId: string;
  /** Nota susulan hanya boleh memakai batch yang sudah masuk pada waktu penjualan asli. */
  pada?: Date;
};

/**
 * Kurangi stok dari batch tertua (FIFO). Hasilnya potongan per batch dengan harga jualnya, untuk dipecah
 * menjadi baris detail_transaksi. Melempar GalatStok kalau stok kurang dan GalatAksesCabang kalau beda cabang.
 */
export async function kurangiStokFifo(tx: Tx, pelaku: Pelaku, m: KurangiStok): Promise<Potongan[]> {
  pastikanBoleh(pelaku, m.cabangId);
  const stok = await kunciStokCabang(tx, m.produkId, m.cabangId);
  if (!stok) throw new GalatStok("Produk ini belum punya stok di cabang tersebut");
  const batches = await kunciBatch(tx, m.produkId, m.cabangId);
  const masalah = cekInvarian(`produk ${m.produkId} cabang ${m.cabangId}`, stok.jumlah, batches);
  if (masalah.length) throw new GalatStok(`Stok tidak konsisten, hubungi owner: ${masalah.join("; ")}`);

  const tersedia = m.pada ? batches.filter((b) => +b.tanggalMasuk <= +m.pada!) : batches;
  if (m.pada && tersedia.reduce((n, b) => n + b.sisa, 0) < m.jumlah) throw new GalatStok("Sisa batch yang sudah masuk pada waktu nota tidak cukup. Periksa tanggal nota dan rekonsiliasi stok dengan owner.");
  const potongan = pecahFifo(tersedia, m.jumlah);
  let saldo = stok.jumlah;
  for (const p of potongan) {
    saldo -= p.jumlah;
    await tx.batchStok.update({ where: { id: p.batchId }, data: { sisa: { decrement: p.jumlah } } });
    await tx.bukuStok.create({
      data: {
        produkId: m.produkId,
        cabangId: m.cabangId,
        batchId: p.batchId,
        tipe: m.tipe,
        perubahan: -p.jumlah,
        saldoAkhir: saldo,
        refId: m.refId,
      },
    });
  }
  await tx.stokCabang.update({ where: { id: stok.id }, data: { jumlah: saldo } });
  return potongan;
}

/** Dipanggil setelah nota dikunci dan dipastikan belum void. Batch asal yang kosong tetap ikut dikunci. */
export async function kembalikanStokBatchAsal(tx: Tx, pelaku: Pelaku, m: {
  produkId: number; cabangId: number; potongan: { batchId: number; jumlah: number }[]; refId: string;
}): Promise<{ stokId: number }> {
  pastikanBoleh(pelaku, m.cabangId);
  const jumlahPerBatch = new Map<number, number>();
  for (const p of m.potongan) {
    if (!Number.isSafeInteger(p.jumlah) || p.jumlah <= 0) throw new GalatStok("Jumlah pengembalian tidak sah");
    jumlahPerBatch.set(p.batchId, (jumlahPerBatch.get(p.batchId) ?? 0) + p.jumlah);
  }
  const stok = await kunciStokCabang(tx, m.produkId, m.cabangId);
  if (!stok) throw new GalatStok("Stok asal transaksi tidak ditemukan");
  const batch = await kunciBatch(tx, m.produkId, m.cabangId, [...jumlahPerBatch.keys()]);
  const masalah = cekInvarian(`produk ${m.produkId} cabang ${m.cabangId}`, stok.jumlah, batch);
  if (masalah.length) throw new GalatStok(`Stok tidak konsisten, hubungi owner: ${masalah.join("; ")}`);
  if ([...jumlahPerBatch.keys()].some((id) => !batch.some((b) => b.id === id))) throw new GalatStok("Batch asal transaksi tidak ditemukan di cabang ini");
  let saldo = stok.jumlah;
  for (const b of batch) {
    const jumlah = jumlahPerBatch.get(b.id);
    if (!jumlah) continue;
    if (b.sisa + jumlah > b.jumlahAwal) throw new GalatStok("Pengembalian melebihi jumlah batch asal");
    saldo += jumlah;
    await tx.batchStok.update({ where: { id: b.id }, data: { sisa: { increment: jumlah } } });
    await tx.bukuStok.create({ data: {
      produkId: m.produkId, cabangId: m.cabangId, batchId: b.id, tipe: "void", perubahan: jumlah, saldoAkhir: saldo, refId: m.refId,
    } });
  }
  await tx.stokCabang.update({ where: { id: stok.id }, data: { jumlah: saldo } });
  return { stokId: stok.id };
}

export type TambahBatch = {
  detailBarangMasukId: number;
  produkId: number;
  cabangId: number;
  jumlah: number;
  hargaBeli: number;
  hargaJual: number;
  tanggalMasuk: Date;
  refId: string;
};

/**
 * Bentuk satu batch baru dari satu baris detail_barang_masuk, lalu tambah stok cabang dan buku_stok.
 * Baris stok_cabang dibuat kalau produk itu belum pernah ada di cabang tersebut.
 */
export async function tambahStokBatch(tx: Tx, pelaku: Pelaku, m: TambahBatch): Promise<{ batchId: number }> {
  pastikanBoleh(pelaku, m.cabangId);
  if (!Number.isInteger(m.jumlah) || m.jumlah < 1) throw new GalatStok("Jumlah harus bilangan bulat 1 atau lebih");
  let stok = await kunciStokCabang(tx, m.produkId, m.cabangId);
  if (!stok) {
    const baru = await tx.stokCabang.create({ data: { produkId: m.produkId, cabangId: m.cabangId, jumlah: 0 } });
    stok = { id: baru.id, jumlah: 0 };
  }
  const batches = await kunciBatch(tx, m.produkId, m.cabangId);
  const masalah = cekInvarian(`produk ${m.produkId} cabang ${m.cabangId}`, stok.jumlah, batches);
  if (masalah.length) throw new GalatStok(`Stok tidak konsisten, hubungi owner: ${masalah.join("; ")}`);

  const batch = await tx.batchStok.create({
    data: {
      detailBarangMasukId: m.detailBarangMasukId,
      produkId: m.produkId,
      cabangId: m.cabangId,
      hargaBeli: m.hargaBeli,
      hargaJual: m.hargaJual,
      jumlahAwal: m.jumlah,
      sisa: m.jumlah,
      tanggalMasuk: m.tanggalMasuk,
    },
  });
  const saldo = stok.jumlah + m.jumlah;
  await tx.stokCabang.update({ where: { id: stok.id }, data: { jumlah: saldo } });
  await tx.bukuStok.create({
    data: {
      produkId: m.produkId,
      cabangId: m.cabangId,
      batchId: batch.id,
      tipe: "masuk",
      perubahan: m.jumlah,
      saldoAkhir: saldo,
      refId: m.refId,
    },
  });
  return { batchId: batch.id };
}

export type TambahPenyesuaian = {
  opnameId: number;
  produkId: number;
  cabangId: number;
  jumlah: number;
  hargaBeli: number;
  hargaJual: number;
  /** Waktu finalisasi, supaya batch penyesuaian dijual paling akhir menurut FIFO. */
  tanggalMasuk: Date;
  /** Nomor opname. */
  refId: string;
};

/**
 * Tambahan Aira untuk stok opname (docs/prd/05-stok-opname.md, finalisasi langkah 5): selisih plus menjadi satu batch
 * penyesuaian baru (`sumber = opname`, tanpa detail_barang_masuk) dengan buku_stok tipe `opname`.
 * Sengaja fungsi terpisah dari `tambahStokBatch` supaya fungsi barang masuk tidak berubah; kunci, cek invarian,
 * dan pola buku_stok-nya sama.
 */
export async function tambahStokPenyesuaian(
  tx: Tx,
  pelaku: Pelaku,
  m: TambahPenyesuaian,
): Promise<{ batchId: number }> {
  pastikanBoleh(pelaku, m.cabangId);
  if (!Number.isInteger(m.jumlah) || m.jumlah < 1) throw new GalatStok("Jumlah harus bilangan bulat 1 atau lebih");
  let stok = await kunciStokCabang(tx, m.produkId, m.cabangId);
  if (!stok) {
    const baru = await tx.stokCabang.create({ data: { produkId: m.produkId, cabangId: m.cabangId, jumlah: 0 } });
    stok = { id: baru.id, jumlah: 0 };
  }
  const batches = await kunciBatch(tx, m.produkId, m.cabangId);
  const masalah = cekInvarian(`produk ${m.produkId} cabang ${m.cabangId}`, stok.jumlah, batches);
  if (masalah.length) throw new GalatStok(`Stok tidak konsisten, hubungi owner: ${masalah.join("; ")}`);

  const batch = await tx.batchStok.create({
    data: {
      sumber: "opname",
      opnameId: m.opnameId,
      detailBarangMasukId: null,
      produkId: m.produkId,
      cabangId: m.cabangId,
      hargaBeli: m.hargaBeli,
      hargaJual: m.hargaJual,
      jumlahAwal: m.jumlah,
      sisa: m.jumlah,
      tanggalMasuk: m.tanggalMasuk,
    },
  });
  const saldo = stok.jumlah + m.jumlah;
  await tx.stokCabang.update({ where: { id: stok.id }, data: { jumlah: saldo } });
  await tx.bukuStok.create({
    data: {
      produkId: m.produkId,
      cabangId: m.cabangId,
      batchId: batch.id,
      tipe: "opname",
      perubahan: m.jumlah,
      saldoAkhir: saldo,
      refId: m.refId,
    },
  });
  return { batchId: batch.id };
}
