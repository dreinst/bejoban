/**
 * Membuat dan mengisi opname draf (docs/prd/05-stok-opname.md, aturan admin 1–5).
 * Sengaja tanpa "server-only" supaya bisa diuji dengan node:test terhadap MySQL. Stok belum berubah di tahap ini.
 */
import { Prisma } from "@/generated/prisma/client";
import { GalatApi, type DetailGalat } from "@/lib/api";
import { ambilNomorBerikut } from "@/lib/nomor";
import type {
  HasilAksiOpname,
  HasilMuatProduk,
  HasilSimpanItem,
  InputItemOpname,
  InputMuatProduk,
  InputSimpanItem,
  PelakuOpname,
} from "../tipe";
import { hitungSelisih } from "./koreksi";
import { catatLogOpname, kunciDraf, type HasilTx, type Tx } from "./opname-dasar";

const STATUS_TERBUKA = ["DRAFT", "SUBMITTED"] as const;

function cabangAdmin(pelaku: PelakuOpname): number {
  if (pelaku.peran === "admin" && pelaku.cabangId !== null) return pelaku.cabangId;
  throw new GalatApi(403, "DITOLAK", "Opname dibuat oleh admin cabang.");
}

/**
 * Dipanggil sesudah ambilNomorBerikut(tx, "OP", ...). Baris nomor_urut OP cabang itu sudah terkunci, jadi dua admin
 * yang membuat opname bersamaan bergiliran, dan yang kedua melihat opname yang baru dibuat yang pertama (hanya satu
 * opname terbuka per cabang). Baris cabang sengaja tidak dikunci: insert ke buku_stok dan batch_stok butuh kunci
 * baca di baris itu (foreign key), jadi kunci eksklusif di sana membuat penjualan di cabang yang sama tertahan.
 *
 * Harus locking read (FOR UPDATE), bukan SELECT biasa: di REPEATABLE READ, SELECT biasa membaca snapshot yang bisa
 * sudah diambil sebelum kunci nomor didapat (misalnya oleh pembacaan lain di transaksi yang sama), sehingga opname
 * yang baru di-commit admin lain tidak terlihat dan dua opname terbuka bisa lolos. Locking read selalu membaca versi
 * terbaru yang sudah di-commit.
 */
async function pastikanTidakAdaYangTerbuka(tx: Tx, cabangId: number): Promise<void> {
  const baris = await tx.$queryRaw<{ id: number; nomor: string }[]>`
    SELECT id, nomor
    FROM stok_opname
    WHERE cabang_id = ${cabangId} AND status IN (${Prisma.join(STATUS_TERBUKA)})
    LIMIT 1
    FOR UPDATE`;
  const terbuka = baris[0];
  if (!terbuka) return;
  const pesan = `Cabang ini masih punya opname terbuka (${terbuka.nomor}). Selesaikan dulu sebelum membuat yang baru.`;
  throw new GalatApi(409, "KONFLIK", pesan, { opnameId: String(terbuka.id) });
}

export async function buatOpnameTx(tx: Tx, pelaku: PelakuOpname): Promise<HasilTx<HasilAksiOpname>> {
  const cabangId = cabangAdmin(pelaku);
  // Nomor diambil dulu: kunci baris nomor_urut-nya yang membuat pembuatan opname di cabang ini bergiliran.
  // Kalau ditolak 409, transaksi batal dan nomornya ikut batal.
  const nomor = await ambilNomorBerikut(tx, "OP", cabangId);
  await pastikanTidakAdaYangTerbuka(tx, cabangId);
  const opname = await tx.stokOpname.create({
    data: { nomor, cabangId, penginputId: pelaku.uid, status: "DRAFT" },
    select: { id: true },
  });
  await catatLogOpname(tx, pelaku, "opname_dibuat", { id: opname.id, nomor, cabangId });
  return { hasil: { id: opname.id, nomor, status: "DRAFT" }, event: [] };
}

async function pastikanKategoriBarang(tx: Tx, kategoriId: number): Promise<void> {
  const kategori = await tx.kategori.findUnique({ where: { id: kategoriId }, select: { tipe: true } });
  if (!kategori) throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", { kategoriId: "Kategori tidak ditemukan" });
  if (kategori.tipe === "barang") return;
  throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", { kategoriId: "Kategori jasa tidak punya stok" });
}

async function pastikanProdukBisaDimuat(tx: Tx, produkId: number): Promise<void> {
  const produk = await tx.produk.findUnique({
    where: { id: produkId },
    select: { aktif: true, kategori: { select: { tipe: true } } },
  });
  if (produk?.aktif && produk.kategori.tipe === "barang") return;
  throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", { produkId: "Produk tidak ditemukan atau bukan barang aktif" });
}

function syaratMuat(input: InputMuatProduk): Prisma.ProdukWhereInput {
  const syarat: Prisma.ProdukWhereInput = { aktif: true, kategori: { tipe: "barang" } };
  if (input.kategoriId !== undefined) syarat.kategoriId = input.kategoriId;
  if (input.produkId !== undefined) syarat.id = input.produkId;
  return syarat;
}

/**
 * Tambah baris untuk semua produk barang aktif (atau satu kategori, atau satu produk) yang belum ada di opname ini.
 * Stok fisik awal = stok sistem (selisih 0) karena kolomnya wajib terisi; admin mengubah yang berbeda.
 */
export async function muatProdukTx(
  tx: Tx,
  pelaku: PelakuOpname,
  id: number,
  input: InputMuatProduk,
): Promise<HasilMuatProduk> {
  const opname = await kunciDraf(tx, pelaku, id);
  if (input.kategoriId !== undefined) await pastikanKategoriBarang(tx, input.kategoriId);
  if (input.produkId !== undefined) await pastikanProdukBisaDimuat(tx, input.produkId);

  const syaratProduk = syaratMuat(input);
  const [produk, sudahAda] = await Promise.all([
    tx.produk.findMany({
      where: { ...syaratProduk, detailOpname: { none: { opnameId: id } } },
      select: { id: true, stokCabang: { where: { cabangId: opname.cabangId }, select: { jumlah: true } } },
      orderBy: { id: "asc" },
    }),
    tx.produk.count({ where: { ...syaratProduk, detailOpname: { some: { opnameId: id } } } }),
  ]);
  if (produk.length === 0) return { ditambah: 0, dilewati: sudahAda };

  await tx.detailOpname.createMany({
    data: produk.map((p) => {
      const stokSistem = p.stokCabang[0]?.jumlah ?? 0;
      return { opnameId: id, produkId: p.id, stokSistem, stokFisik: stokSistem, selisih: 0 };
    }),
  });
  return { ditambah: produk.length, dilewati: sudahAda };
}

async function pastikanProdukBarang(tx: Tx, baris: InputItemOpname[]): Promise<void> {
  const produk = await tx.produk.findMany({
    where: { id: { in: baris.map((b) => b.produkId) } },
    select: { id: true, kategori: { select: { tipe: true } } },
  });
  const peta = new Map(produk.map((p) => [p.id, p.kategori.tipe]));
  const detail: DetailGalat = {};
  baris.forEach((b, i) => {
    const tipe = peta.get(b.produkId);
    if (tipe === undefined) detail[`baris.${i}.produkId`] = "Produk tidak ditemukan";
    else if (tipe !== "barang") detail[`baris.${i}.produkId`] = "Produk jasa tidak punya stok";
  });
  if (Object.keys(detail).length === 0) return;
  throw new GalatApi(422, "VALIDASI", "Sebagian produk tidak bisa dihitung.", detail);
}

async function bacaStokSistem(tx: Tx, cabangId: number, produkId: number[]): Promise<Map<number, number>> {
  if (produkId.length === 0) return new Map();
  const stok = await tx.stokCabang.findMany({
    where: { cabangId, produkId: { in: produkId } },
    select: { produkId: true, jumlah: true },
  });
  return new Map(stok.map((s) => [s.produkId, s.jumlah]));
}

type BarisLama = { id: number; produkId: number; stokSistem: number; stokFisik: number };

/**
 * Stok sistem diambil saat baris pertama kali disimpan, dan diambil ulang hanya bila stok fisiknya diubah
 * (saat itulah admin menghitung ulang). Kalau diambil ulang di setiap simpan, selisih yang sudah dicek admin bisa
 * bergeser karena penjualan di antara dua simpan. Finalisasi tetap aman: koreksi = stok saat itu + selisih.
 */
function perluStokBaru(item: InputItemOpname, lama: BarisLama | undefined): boolean {
  if (!lama) return true;
  return item.stokFisik !== lama.stokFisik;
}

function isiBaris(item: InputItemOpname, stokSistem: number) {
  const selisih = hitungSelisih(item.stokFisik, stokSistem);
  // Baris tanpa selisih tidak butuh alasan; dibersihkan supaya ringkasan per alasan tidak menghitungnya.
  const adaSelisih = selisih !== 0;
  const keterangan = item.keteranganSelisih?.trim() || null;
  return {
    stokSistem,
    stokFisik: item.stokFisik,
    selisih,
    alasanSelisih: adaSelisih ? (item.alasanSelisih ?? null) : null,
    keteranganSelisih: adaSelisih ? keterangan : null,
  };
}

export async function simpanItemTx(
  tx: Tx,
  pelaku: PelakuOpname,
  id: number,
  input: InputSimpanItem,
): Promise<HasilSimpanItem> {
  const opname = await kunciDraf(tx, pelaku, id);
  await pastikanProdukBarang(tx, input.baris);

  const daftarLama = await tx.detailOpname.findMany({
    where: { opnameId: id, produkId: { in: input.baris.map((b) => b.produkId) } },
    select: { id: true, produkId: true, stokSistem: true, stokFisik: true },
  });
  const lama = new Map(daftarLama.map((b) => [b.produkId, b]));
  const produkPerluStok = input.baris.filter((b) => perluStokBaru(b, lama.get(b.produkId))).map((b) => b.produkId);
  const stokSekarang = await bacaStokSistem(tx, opname.cabangId, produkPerluStok);

  for (const item of input.baris) {
    const barisLama = lama.get(item.produkId);
    const stokSistem = perluStokBaru(item, barisLama)
      ? (stokSekarang.get(item.produkId) ?? 0)
      : (barisLama?.stokSistem ?? 0);
    const data = isiBaris(item, stokSistem);
    if (barisLama) await tx.detailOpname.update({ where: { id: barisLama.id }, data });
    else await tx.detailOpname.create({ data: { opnameId: id, produkId: item.produkId, ...data } });
  }
  return { disimpan: input.baris.length };
}

export async function hapusItemTx(tx: Tx, pelaku: PelakuOpname, id: number, produkId: number): Promise<void> {
  await kunciDraf(tx, pelaku, id);
  const { count } = await tx.detailOpname.deleteMany({ where: { opnameId: id, produkId } });
  if (count > 0) return;
  throw new GalatApi(404, "TIDAK_DITEMUKAN", "Produk ini tidak ada di opname.");
}
