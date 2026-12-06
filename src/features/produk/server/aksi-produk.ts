import "server-only";
import { catatAktivitas } from "@/features/auth/log";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { EventRealtime } from "@/lib/realtime";
import type { InputProdukBaru, InputProdukUbah } from "../tipe";
import { simpanProdukBaru, type ProdukTersimpan } from "./buat-produk-tx";
import { NAMA_SATUAN_DASAR } from "./satuan";
import { catatLogTx, eventMaster, galatValidasi, kosongKeNull, tidakDitemukan, type HasilAksi } from "./umum";

const PESAN_KHUSUS_OWNER = "Hanya owner yang dapat mengubah harga acuan atau status produk";

export type { ProdukTersimpan };

// ---------------------------------------------------------------------------
// Pemeriksaan bersama
// ---------------------------------------------------------------------------

async function ambilKategoriAktif(kategoriId: number): Promise<{ id: number; tipe: "barang" | "jasa" }> {
  const kategori = await db.kategori.findUnique({
    where: { id: kategoriId },
    select: { id: true, tipe: true, aktif: true },
  });
  if (!kategori) throw galatValidasi("kategoriId", "Kategori tidak ditemukan");
  if (!kategori.aktif) throw galatValidasi("kategoriId", "Kategori sudah nonaktif");
  return kategori;
}

async function pastikanKodeBebas(kode: string): Promise<void> {
  const sama = await db.produk.findUnique({ where: { kode }, select: { id: true } });
  if (sama) throw new GalatApi(409, "KONFLIK", "Kode produk sudah dipakai", { kode: "Kode produk sudah dipakai" });
}

async function pastikanBarcodeBebas(barcode: string | null | undefined, kecualiId?: number): Promise<void> {
  if (!barcode) return;
  const sama = await db.produk.findUnique({ where: { barcode }, select: { id: true } });
  if (!sama || sama.id === kecualiId) return;
  throw new GalatApi(409, "KONFLIK", "Barcode sudah dipakai produk lain", { barcode: "Barcode sudah dipakai produk lain" });
}

// ---------------------------------------------------------------------------
// Buat produk
// ---------------------------------------------------------------------------

function eventProdukBaru(sesi: Sesi, produk: ProdukTersimpan): EventRealtime[] {
  const event: EventRealtime[] = [eventMaster("produk", produk.id)];
  if (sesi.peran !== "admin") return event;
  event.push({
    ruang: "owner",
    nama: "produk:baru",
    data: { ...produk, pembuat: sesi.username, cabang: sesi.namaCabang },
  });
  return event;
}

export async function buatProduk(sesi: Sesi, input: InputProdukBaru): Promise<HasilAksi<ProdukTersimpan>> {
  const kategori = await ambilKategoriAktif(input.kategoriId);
  await pastikanKodeBebas(input.kode);
  await pastikanBarcodeBebas(kosongKeNull(input.barcode));

  const produk = await db.$transaction((tx) =>
    simpanProdukBaru(tx, sesi.uid, {
      kode: input.kode,
      nama: input.nama,
      kategoriId: kategori.id,
      tipeKategori: kategori.tipe,
      merek: kosongKeNull(input.merek) ?? null,
      ukuran: kosongKeNull(input.ukuran) ?? null,
      barcode: kosongKeNull(input.barcode) ?? null,
      hargaAcuan: input.hargaAcuan,
      batasMinimum: input.batasMinimum,
    }),
  );
  return { hasil: produk, event: eventProdukBaru(sesi, produk) };
}

// ---------------------------------------------------------------------------
// Ubah produk
// ---------------------------------------------------------------------------

async function tolakFieldKhususOwner(sesi: Sesi, id: number, input: InputProdukUbah): Promise<void> {
  if (sesi.peran === "owner") return;
  if (input.hargaAcuan === undefined && input.aktif === undefined) return;
  await catatAktivitas(sesi.uid, "aksi_ditolak", "produk", { id, alasan: "field_khusus_owner" });
  throw new GalatApi(403, "DITOLAK", PESAN_KHUSUS_OWNER);
}

/** Produk yang masih punya stok tidak boleh dinonaktifkan; detail berisi sisa stok per cabang. */
async function pastikanBolehNonaktif(produkId: number): Promise<void> {
  const masihAda = await db.stokCabang.findMany({
    where: { produkId, jumlah: { gt: 0 } },
    select: { jumlah: true, cabang: { select: { nama: true } } },
  });
  if (masihAda.length === 0) return;
  const detail = Object.fromEntries(masihAda.map((s) => [s.cabang.nama, `${s.jumlah} ${NAMA_SATUAN_DASAR}`]));
  throw new GalatApi(422, "VALIDASI", "Produk masih punya stok. Kosongkan stok lewat opname sebelum menonaktifkan.", detail);
}

async function pastikanKategoriSetipe(kategoriIdBaru: number, tipeLama: "barang" | "jasa"): Promise<void> {
  const kategori = await ambilKategoriAktif(kategoriIdBaru);
  if (kategori.tipe === tipeLama) return;
  throw galatValidasi("kategoriId", "Kategori baru harus bertipe sama (barang atau jasa)");
}

const PILIH_LAMA = {
  kategoriId: true,
  aktif: true,
  hargaAcuan: true,
  kategori: { select: { tipe: true } },
} satisfies Prisma.ProdukSelect;

type ProdukLama = Prisma.ProdukGetPayload<{ select: typeof PILIH_LAMA }>;

async function periksaPerubahan(sesi: Sesi, id: number, input: InputProdukUbah): Promise<ProdukLama> {
  await tolakFieldKhususOwner(sesi, id, input);
  const lama = await db.produk.findUnique({ where: { id }, select: PILIH_LAMA });
  if (!lama) throw tidakDitemukan("Produk");
  if (input.kategoriId !== undefined && input.kategoriId !== lama.kategoriId) {
    await pastikanKategoriSetipe(input.kategoriId, lama.kategori.tipe);
  }
  await pastikanBarcodeBebas(kosongKeNull(input.barcode), id);
  if (input.aktif === false && lama.aktif) await pastikanBolehNonaktif(id);
  return lama;
}

export async function ubahProduk(sesi: Sesi, id: number, input: InputProdukUbah): Promise<HasilAksi<ProdukTersimpan>> {
  const lama = await periksaPerubahan(sesi, id, input);
  const hargaBerubah = input.hargaAcuan !== undefined && !lama.hargaAcuan?.equals(input.hargaAcuan);

  const produk = await db.$transaction(async (tx) => {
    const baru = await tx.produk.update({
      where: { id },
      data: {
        nama: input.nama,
        kategoriId: input.kategoriId,
        merek: kosongKeNull(input.merek),
        ukuran: kosongKeNull(input.ukuran),
        barcode: kosongKeNull(input.barcode),
        hargaAcuan: input.hargaAcuan,
        aktif: input.aktif,
      },
      select: { id: true, kode: true, nama: true },
    });
    // Riwayat harga acuan saja; harga batch yang sudah ada tidak ikut berubah.
    if (hargaBerubah && input.hargaAcuan !== undefined) {
      await tx.riwayatHarga.create({ data: { produkId: id, harga: input.hargaAcuan, berlakuMulai: new Date() } });
    }
    await catatLogTx(tx, sesi.uid, "produk_diubah", "produk", {
      id,
      sebelum: { kategoriId: lama.kategoriId, aktif: lama.aktif, hargaAcuan: lama.hargaAcuan?.toString() ?? null },
      perubahan: { ...input },
    });
    return baru;
  });
  return { hasil: produk, event: [eventMaster("produk", id)] };
}
