import "server-only";
import { GalatApi, type DetailGalat } from "@/lib/api";
import type { Sesi } from "@/lib/akses";
import { db } from "@/lib/db";
import type {
  BarisSatuanProduk,
  InputSatuanMaster,
  InputSatuanMasterUbah,
  SatuanMasterDto,
  SatuanProdukDto,
} from "../tipe";
import { satuanProduk } from "./query";
import { NAMA_SATUAN_DASAR } from "./satuan";
import { catatLogTx, eventMaster, galatValidasi, tidakDitemukan, type HasilAksi, type Tx } from "./umum";

const PILIH_MASTER = { id: true, nama: true, isiTetap: true, aktif: true } as const;

type Master = SatuanMasterDto;

// ---------------------------------------------------------------------------
// Satuan master (owner)
// ---------------------------------------------------------------------------

export async function buatSatuanMaster(sesi: Sesi, input: InputSatuanMaster): Promise<HasilAksi<Master>> {
  const sama = await db.satuan.findUnique({ where: { nama: input.nama }, select: { id: true } });
  if (sama) throw new GalatApi(409, "KONFLIK", "Satuan sudah ada", { nama: "Satuan sudah ada" });

  const satuan = await db.$transaction(async (tx) => {
    const baru = await tx.satuan.create({ data: { nama: input.nama, isiTetap: input.isiTetap ?? null }, select: PILIH_MASTER });
    await catatLogTx(tx, sesi.uid, "satuan_dibuat", "satuan", { id: baru.id, nama: baru.nama, isiTetap: baru.isiTetap });
    return baru;
  });
  return { hasil: satuan, event: [eventMaster("satuan", satuan.id)] };
}

export async function ubahSatuanMaster(sesi: Sesi, id: number, input: InputSatuanMasterUbah): Promise<HasilAksi<Master>> {
  const lama = await db.satuan.findUnique({ where: { id }, select: PILIH_MASTER });
  if (!lama) throw tidakDitemukan("Satuan");
  if (lama.nama === NAMA_SATUAN_DASAR && !input.aktif) {
    throw galatValidasi("aktif", "Satuan pcs tidak bisa dinonaktifkan");
  }

  const satuan = await db.$transaction(async (tx) => {
    const baru = await tx.satuan.update({ where: { id }, data: { aktif: input.aktif }, select: PILIH_MASTER });
    await catatLogTx(tx, sesi.uid, "satuan_diubah", "satuan", { id, aktifSebelum: lama.aktif, aktif: baru.aktif });
    return baru;
  });
  return { hasil: satuan, event: [eventMaster("satuan", id)] };
}

// ---------------------------------------------------------------------------
// Satuan produk (khusus owner, dijaga di route handler)
// ---------------------------------------------------------------------------

async function ambilProdukBarang(produkId: number): Promise<void> {
  const produk = await db.produk.findUnique({
    where: { id: produkId },
    select: { kategori: { select: { tipe: true } } },
  });
  if (!produk) throw tidakDitemukan("Produk");
  if (produk.kategori.tipe === "jasa") throw galatValidasi("_", "Produk jasa tidak memakai satuan");
}

function pastikanTanpaGanda(daftar: BarisSatuanProduk[], master: Map<number, Master>): void {
  const terlihat = new Set<number>();
  for (const baris of daftar) {
    if (terlihat.has(baris.satuanId)) {
      const nama = master.get(baris.satuanId)?.nama ?? "yang sama";
      throw new GalatApi(409, "KONFLIK", `Satuan ${nama} ditambahkan dua kali`);
    }
    terlihat.add(baris.satuanId);
  }
}

/** Pesan galat untuk satu baris, atau null bila baris sah. */
function periksaBaris(baris: BarisSatuanProduk, master: Master | undefined, sudahAda: boolean): string | null {
  if (!master) return "Satuan tidak ditemukan";
  if (master.nama === NAMA_SATUAN_DASAR) {
    if (baris.isi !== 1) return "Isi pcs selalu 1";
    if (!baris.aktif) return "Satuan pcs tidak bisa dinonaktifkan";
    return null;
  }
  if (!sudahAda && !master.aktif) return `Satuan ${master.nama} sudah nonaktif`;
  if (master.isiTetap !== null && baris.isi !== master.isiTetap) return `Isi ${master.nama} selalu ${master.isiTetap}`;
  if (master.isiTetap === null && baris.isi <= 1) return `Isi ${master.nama} harus bilangan bulat lebih dari 1`;
  return null;
}

function periksaDaftar(daftar: BarisSatuanProduk[], master: Map<number, Master>, idLama: Set<number>): void {
  const detail: DetailGalat = {};
  daftar.forEach((baris, indeks) => {
    const pesan = periksaBaris(baris, master.get(baris.satuanId), idLama.has(baris.satuanId));
    if (pesan) detail[`${indeks}.isi`] = pesan;
  });
  const adaPcs = daftar.some((b) => master.get(b.satuanId)?.nama === NAMA_SATUAN_DASAR);
  if (!adaPcs) detail._ = "Satuan pcs wajib ada";
  if (Object.keys(detail).length > 0) throw new GalatApi(422, "VALIDASI", "Periksa kembali isian.", detail);
}

/** Satuan yang dibuang dari daftar: dihapus bila belum pernah dipakai barang masuk, selain itu dinonaktifkan. */
async function lepasSatuan(tx: Tx, produkId: number, satuanId: number[]): Promise<void> {
  if (satuanId.length === 0) return;
  const terpakai = await tx.detailBarangMasuk.findMany({
    where: { produkId, satuanId: { in: satuanId } },
    select: { satuanId: true },
    distinct: ["satuanId"],
  });
  const idTerpakai = terpakai.map((d) => d.satuanId);
  const idBebas = satuanId.filter((id) => !idTerpakai.includes(id));
  await tx.produkSatuan.updateMany({ where: { produkId, satuanId: { in: idTerpakai } }, data: { aktif: false } });
  await tx.produkSatuan.deleteMany({ where: { produkId, satuanId: { in: idBebas } } });
}

export async function simpanSatuanProduk(
  sesi: Sesi,
  produkId: number,
  daftar: BarisSatuanProduk[],
): Promise<HasilAksi<SatuanProdukDto[]>> {
  await ambilProdukBarang(produkId);
  const [daftarMaster, lama] = await Promise.all([
    db.satuan.findMany({ where: { id: { in: daftar.map((b) => b.satuanId) } }, select: PILIH_MASTER }),
    db.produkSatuan.findMany({ where: { produkId }, select: { satuanId: true, isi: true, aktif: true } }),
  ]);
  const master = new Map(daftarMaster.map((m) => [m.id, m]));
  pastikanTanpaGanda(daftar, master);
  periksaDaftar(daftar, master, new Set(lama.map((s) => s.satuanId)));

  const dibuang = lama.filter((s) => !daftar.some((b) => b.satuanId === s.satuanId)).map((s) => s.satuanId);
  await db.$transaction(async (tx) => {
    for (const b of daftar) {
      // Isi baru hanya berlaku untuk barang masuk berikutnya: detail lama menyimpan salinan isi.
      await tx.produkSatuan.upsert({
        where: { produkId_satuanId: { produkId, satuanId: b.satuanId } },
        update: { isi: b.isi, aktif: b.aktif },
        create: { produkId, satuanId: b.satuanId, isi: b.isi, aktif: b.aktif },
      });
    }
    await lepasSatuan(tx, produkId, dibuang);
    await catatLogTx(tx, sesi.uid, "satuan_produk_diubah", "produk", { produkId, sebelum: lama, sesudah: daftar });
  });
  return { hasil: await satuanProduk(produkId), event: [eventMaster("produk", produkId)] };
}
