/**
 * Finalisasi opname oleh owner (docs/prd/05-stok-opname.md, aturan owner 3). Satu transaksi: kalau satu baris gagal,
 * seluruh koreksi batal dan opname tetap SUBMITTED.
 *
 * Koreksi dihitung dari stok saat finalisasi (stok terkunci + selisih), bukan menimpa dengan angka saat dihitung,
 * karena kasir tidak dibekukan selama opname. Perubahan stok selalu lewat src/features/stok/mutasi.ts.
 * Sengaja tanpa "server-only" supaya bisa diuji dengan node:test terhadap MySQL.
 */
import { Prisma } from "@/generated/prisma/client";
import { siapkanBarisStok } from "@/features/barang-masuk/server/simpan-tx";
import { evaluasiPeringatan } from "@/features/peringatan/server/evaluasi";
import { kurangiStokFifo, tambahStokPenyesuaian } from "@/features/stok/mutasi";
import { GalatApi, type DetailGalat } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime-tipe";
import type { HasilAksiOpname, PelakuOpname } from "../tipe";
import {
  catatLogOpname,
  eventDiputuskan,
  pastikanStatus,
  type HasilTx,
  type OpnameTerkunci,
  type Tx,
} from "./opname-dasar";

type StokTerkunci = { id: number; jumlah: number };
type HargaPenyesuaian = { hargaBeli: number; hargaJual: number };

type RencanaBaris = {
  produkId: number;
  nama: string;
  selisih: number;
  stokSebelum: number;
  stokCabangId: number | null;
};

type KonteksFinal = { tx: Tx; owner: PelakuOpname; opname: OpnameTerkunci; waktu: Date };

/** Ubah status hanya bila masih SUBMITTED, supaya finalisasi dari dua tab tidak sama-sama berhasil. */
async function tandaiFinal(tx: Tx, owner: PelakuOpname, id: number, waktu: Date): Promise<void> {
  const { count } = await tx.stokOpname.updateMany({
    where: { id, status: "SUBMITTED" },
    data: { status: "FINALIZED", finalizedAt: waktu, finalizedBy: owner.uid },
  });
  if (count > 0) return;
  const ada = await tx.stokOpname.findUnique({ where: { id }, select: { status: true } });
  if (!ada) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Opname tidak ditemukan.");
  pastikanStatus(ada, "SUBMITTED");
  throw new GalatApi(409, "KONFLIK", "Opname sedang diproses. Muat ulang halaman.");
}

/** Kunci semua baris stok produk opname ini sekaligus, urut produk, sama seperti urutan barang masuk. */
async function kunciStokOpname(tx: Tx, cabangId: number, produkId: number[]): Promise<Map<number, StokTerkunci>> {
  const baris = await tx.$queryRaw<{ id: number; produkId: number; jumlah: number }[]>`
    SELECT id, produk_id AS produkId, jumlah
    FROM stok_cabang
    WHERE cabang_id = ${cabangId} AND produk_id IN (${Prisma.join(produkId)})
    ORDER BY produk_id
    FOR UPDATE`;
  return new Map(baris.map((b) => [Number(b.produkId), { id: Number(b.id), jumlah: Number(b.jumlah) }]));
}

async function susunRencana(tx: Tx, opname: OpnameTerkunci): Promise<RencanaBaris[]> {
  const baris = await tx.detailOpname.findMany({
    where: { opnameId: opname.id },
    select: { produkId: true, selisih: true, produk: { select: { nama: true } } },
    orderBy: { produkId: "asc" },
  });
  if (baris.length === 0) return [];
  const stok = await kunciStokOpname(tx, opname.cabangId, baris.map((b) => b.produkId));
  return baris.map((b) => ({
    produkId: b.produkId,
    nama: b.produk.nama,
    selisih: b.selisih,
    stokSebelum: stok.get(b.produkId)?.jumlah ?? 0,
    stokCabangId: stok.get(b.produkId)?.id ?? null,
  }));
}

/** Barang yang terjual setelah dihitung bisa membuat stok akhir negatif; owner mengembalikan opname untuk dihitung ulang. */
function pastikanTidakNegatif(rencana: RencanaBaris[]): void {
  const detail: DetailGalat = {};
  for (const r of rencana) {
    const stokAkhir = r.stokSebelum + r.selisih;
    if (stokAkhir >= 0) continue;
    detail[`produk.${r.produkId}`] = `${r.nama}: stok sekarang ${r.stokSebelum}, selisih ${r.selisih}, hasil ${stokAkhir}`;
  }
  if (Object.keys(detail).length === 0) return;
  const pesan = "Stok sebagian produk akan menjadi negatif. Kembalikan opname agar dihitung ulang.";
  throw new GalatApi(422, "VALIDASI", pesan, detail);
}

/**
 * Harga batch penyesuaian. Harga jual: harga acuan produk, atau harga jual batch terbaru di cabang ini (harga batch
 * per cabang). Harga beli: batch terbaru di cabang mana pun, atau 0. Tanpa harga jual sama sekali → 422.
 */
async function hargaPenyesuaian(
  tx: Tx,
  cabangId: number,
  rencanaPlus: RencanaBaris[],
): Promise<Map<number, HargaPenyesuaian>> {
  const hasil = new Map<number, HargaPenyesuaian>();
  if (rencanaPlus.length === 0) return hasil;
  const produkId = rencanaPlus.map((r) => r.produkId);
  const [produk, batch] = await Promise.all([
    tx.produk.findMany({ where: { id: { in: produkId } }, select: { id: true, hargaAcuan: true } }),
    tx.batchStok.findMany({
      where: { produkId: { in: produkId } },
      select: { produkId: true, cabangId: true, hargaBeli: true, hargaJual: true },
      orderBy: [{ tanggalMasuk: "desc" }, { id: "desc" }],
    }),
  ]);
  const acuan = new Map(produk.map((p) => [p.id, p.hargaAcuan]));

  const detail: DetailGalat = {};
  for (const r of rencanaPlus) {
    const terbaru = batch.find((b) => b.produkId === r.produkId);
    const terbaruCabang = batch.find((b) => b.produkId === r.produkId && b.cabangId === cabangId);
    const hargaJual = acuan.get(r.produkId) ?? terbaruCabang?.hargaJual ?? null;
    if (hargaJual === null) {
      detail[`produk.${r.produkId}`] = `${r.nama}: isi harga acuan produk dulu`;
      continue;
    }
    hasil.set(r.produkId, { hargaJual: hargaJual.toNumber(), hargaBeli: terbaru?.hargaBeli.toNumber() ?? 0 });
  }
  if (Object.keys(detail).length === 0) return hasil;
  throw new GalatApi(422, "VALIDASI", "Isi harga acuan produk dulu untuk selisih plus.", detail);
}

async function kurangiBaris(k: KonteksFinal, r: RencanaBaris): Promise<number> {
  if (r.stokCabangId === null) throw new GalatApi(500, "GALAT", `Baris stok produk ${r.produkId} tidak terkunci`);
  await kurangiStokFifo(k.tx, k.owner, {
    produkId: r.produkId,
    cabangId: k.opname.cabangId,
    jumlah: -r.selisih,
    tipe: "opname",
    refId: k.opname.nomor,
  });
  return r.stokCabangId;
}

async function tambahBaris(k: KonteksFinal, r: RencanaBaris, harga: HargaPenyesuaian | undefined): Promise<number> {
  if (!harga) throw new GalatApi(500, "GALAT", `Harga penyesuaian produk ${r.produkId} tidak termuat`);
  const stokCabangId = r.stokCabangId ?? (await siapkanBarisStok(k.tx, r.produkId, k.opname.cabangId));
  await tambahStokPenyesuaian(k.tx, k.owner, {
    opnameId: k.opname.id,
    produkId: r.produkId,
    cabangId: k.opname.cabangId,
    jumlah: r.selisih,
    hargaBeli: harga.hargaBeli,
    hargaJual: harga.hargaJual,
    tanggalMasuk: k.waktu,
    refId: k.opname.nomor,
  });
  return stokCabangId;
}

/**
 * Stok sebelum koreksi untuk semua baris dalam satu query, bukan satu UPDATE per baris (opname 1000 produk dulu melewati
 * batas waktu transaksi). Dipanggil sebelum mutasi apa pun; baris stok_cabang sudah terkunci di susunRencana, jadi
 * angkanya sama dengan stokSebelum di rencana. Produk tanpa baris stok dicatat 0.
 */
async function catatStokSebelum(tx: Tx, opname: OpnameTerkunci): Promise<void> {
  await tx.$executeRaw`
    UPDATE detail_opname d
    LEFT JOIN stok_cabang s ON s.produk_id = d.produk_id AND s.cabang_id = ${opname.cabangId}
    SET d.stock_before_adjustment = COALESCE(s.jumlah, 0)
    WHERE d.opname_id = ${opname.id}`;
}

/** Satu baris berselisih: terapkan selisih lewat mutasi.ts, lalu evaluasi peringatan. */
async function terapkanBaris(
  k: KonteksFinal,
  r: RencanaBaris,
  harga: Map<number, HargaPenyesuaian>,
): Promise<EventRealtime[]> {
  const stokCabangId = r.selisih < 0 ? await kurangiBaris(k, r) : await tambahBaris(k, r, harga.get(r.produkId));
  return evaluasiPeringatan(k.tx, stokCabangId);
}

export async function finalisasiOpnameTx(
  tx: Tx,
  owner: PelakuOpname,
  id: number,
): Promise<HasilTx<HasilAksiOpname>> {
  const waktu = new Date();
  await tandaiFinal(tx, owner, id, waktu);
  const dokumen = await tx.stokOpname.findUniqueOrThrow({ where: { id }, select: { nomor: true, cabangId: true } });
  const opname: OpnameTerkunci = { id, nomor: dokumen.nomor, cabangId: dokumen.cabangId, status: "FINALIZED" };

  const rencana = await susunRencana(tx, opname);
  pastikanTidakNegatif(rencana);
  const harga = await hargaPenyesuaian(tx, opname.cabangId, rencana.filter((r) => r.selisih > 0));

  await catatStokSebelum(tx, opname);
  const k: KonteksFinal = { tx, owner, opname, waktu };
  const event: EventRealtime[] = [];
  const berselisih = rencana.filter((r) => r.selisih !== 0);
  for (const r of berselisih) event.push(...(await terapkanBaris(k, r, harga)));

  const berubah = berselisih.length;
  await catatLogOpname(tx, owner, "opname_difinalisasi", { id, nomor: opname.nomor, jumlahBaris: rencana.length, berubah });
  event.push(eventDiputuskan(opname, "FINALIZED"));
  return { hasil: { id, nomor: opname.nomor, status: "FINALIZED" }, event };
}
