import "server-only";
import { GalatApi } from "@/lib/api";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type { InputKategoriBaru, InputKategoriUbah, KategoriDto, TipeKategori } from "../tipe";
import { keKategoriDto } from "./query";
import { catatLogTx, eventMaster, galatValidasi, tidakDitemukan, type HasilAksi } from "./umum";

const PILIH = { id: true, nama: true, tipe: true, pakaiStok: true, aktif: true } as const;

/** Kategori barang memakai stok, kategori jasa tidak. Diturunkan di server, tidak dikirim klien. */
function pakaiStokDariTipe(tipe: TipeKategori): boolean {
  return tipe === "barang";
}

/** Kolasi kolom nama tidak peka huruf besar, jadi "oli" dianggap sama dengan "Oli". */
async function pastikanNamaKategoriBebas(nama: string, kecualiId?: number): Promise<void> {
  const sama = await db.kategori.findFirst({
    where: { nama, ...(kecualiId ? { NOT: { id: kecualiId } } : {}) },
    select: { id: true },
  });
  if (sama) throw new GalatApi(409, "KONFLIK", "Kategori sudah ada", { nama: "Kategori sudah ada" });
}

export async function buatKategori(sesi: Sesi, input: InputKategoriBaru): Promise<HasilAksi<KategoriDto>> {
  await pastikanNamaKategoriBebas(input.nama);
  const kategori = await db.$transaction(async (tx) => {
    const baru = await tx.kategori.create({
      data: { nama: input.nama, tipe: input.tipe, pakaiStok: pakaiStokDariTipe(input.tipe) },
      select: PILIH,
    });
    await catatLogTx(tx, sesi.uid, "kategori_dibuat", "kategori", { id: baru.id, nama: baru.nama, tipe: baru.tipe });
    return baru;
  });
  return { hasil: keKategoriDto(kategori, 0), event: [eventMaster("kategori", kategori.id)] };
}

export async function ubahKategori(
  sesi: Sesi,
  id: number,
  input: InputKategoriUbah,
): Promise<HasilAksi<KategoriDto>> {
  const lama = await db.kategori.findUnique({
    where: { id },
    select: { ...PILIH, _count: { select: { produk: true } } },
  });
  if (!lama) throw tidakDitemukan("Kategori");
  if (input.nama !== undefined) await pastikanNamaKategoriBebas(input.nama, id);

  const tipeBerubah = input.tipe !== undefined && input.tipe !== lama.tipe;
  if (tipeBerubah && lama._count.produk > 0) {
    throw galatValidasi("tipe", "Tipe tidak bisa diubah karena kategori sudah punya produk");
  }

  const kategori = await db.$transaction(async (tx) => {
    const baru = await tx.kategori.update({
      where: { id },
      data: {
        nama: input.nama,
        aktif: input.aktif,
        ...(input.tipe ? { tipe: input.tipe, pakaiStok: pakaiStokDariTipe(input.tipe) } : {}),
      },
      select: PILIH,
    });
    await catatLogTx(tx, sesi.uid, "kategori_diubah", "kategori", {
      id,
      sebelum: { nama: lama.nama, tipe: lama.tipe, aktif: lama.aktif },
      sesudah: { nama: baru.nama, tipe: baru.tipe, aktif: baru.aktif },
    });
    return baru;
  });
  return { hasil: keKategoriDto(kategori, lama._count.produk), event: [eventMaster("kategori", id)] };
}
