/**
 * Perpindahan status opname tanpa koreksi stok: kirim (DRAFT → SUBMITTED) dan kembalikan (SUBMITTED → DRAFT).
 * Sengaja tanpa "server-only" supaya bisa diuji dengan node:test terhadap MySQL.
 */
import { GalatApi, type DetailGalat } from "@/lib/api";
import type { HasilAksiOpname, InputKembalikan, PelakuOpname } from "../tipe";
import { periksaBarisKirim } from "./koreksi";
import {
  catatLogOpname,
  eventDiputuskan,
  kunciDraf,
  kunciOpname,
  pastikanStatus,
  type HasilTx,
  type Tx,
} from "./opname-dasar";

type BarisKirim = { produkId: number; selisih: number; alasanSelisih: string | null; produk: { nama: string } };

function pastikanBolehDikirim(baris: BarisKirim[]): void {
  if (baris.length === 0) {
    const pesan = "Tambahkan minimal satu produk sebelum mengirim opname.";
    throw new GalatApi(422, "VALIDASI", pesan, { baris: pesan });
  }
  const tanpaAlasan = new Set(periksaBarisKirim(baris));
  if (tanpaAlasan.size === 0) return;

  const detail: DetailGalat = {};
  for (const b of baris) {
    if (tanpaAlasan.has(b.produkId)) detail[`produk.${b.produkId}`] = `${b.produk.nama}: alasan selisih belum diisi`;
  }
  throw new GalatApi(422, "VALIDASI", "Isi alasan untuk setiap produk yang berselisih.", detail);
}

/** Admin mengirim draf ke owner. Ditolak bila ada selisih tanpa alasan (PRD aturan admin 6). */
export async function kirimOpnameTx(tx: Tx, pelaku: PelakuOpname, id: number): Promise<HasilTx<HasilAksiOpname>> {
  const opname = await kunciDraf(tx, pelaku, id);
  const baris = await tx.detailOpname.findMany({
    where: { opnameId: id },
    select: { produkId: true, selisih: true, alasanSelisih: true, produk: { select: { nama: true } } },
  });
  pastikanBolehDikirim(baris);

  await tx.stokOpname.update({ where: { id }, data: { status: "SUBMITTED", submittedAt: new Date() } });
  const jumlahSelisih = baris.filter((b) => b.selisih !== 0).length;
  await catatLogOpname(tx, pelaku, "opname_dikirim", { id, nomor: opname.nomor, jumlahBaris: baris.length, jumlahSelisih });
  return {
    hasil: { id, nomor: opname.nomor, status: "SUBMITTED" },
    event: [
      {
        ruang: "owner",
        nama: "opname:dikirim",
        data: { id, nomor: opname.nomor, cabangId: opname.cabangId, jumlahSelisih },
      },
    ],
  };
}

/** Owner mengembalikan opname ke admin untuk dihitung ulang, dengan catatan wajib. */
export async function kembalikanOpnameTx(
  tx: Tx,
  owner: PelakuOpname,
  id: number,
  input: InputKembalikan,
): Promise<HasilTx<HasilAksiOpname>> {
  const opname = await kunciOpname(tx, id);
  pastikanStatus(opname, "SUBMITTED");
  const catatan = input.catatan.trim();

  await tx.stokOpname.update({
    where: { id },
    data: { status: "DRAFT", submittedAt: null, catatanOwner: catatan },
  });
  await catatLogOpname(tx, owner, "opname_dikembalikan", { id, nomor: opname.nomor, catatan });
  return {
    hasil: { id, nomor: opname.nomor, status: "DRAFT" },
    event: [eventDiputuskan(opname, "DRAFT")],
  };
}
