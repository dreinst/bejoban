// Tes simpan barang masuk terhadap MySQL sungguhan. Hanya jalan kalau DATABASE_URL_UJI diisi (database yang sudah
// di-migrate dan di-seed, JANGAN database produksi). Tes membuat produk uji sendiri lalu menghapusnya lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
// Catatan: nomor_urut BM hari ini ikut bertambah dan tidak dikembalikan.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { evaluasiPeringatan } from "../src/features/peringatan/server/evaluasi";
import {
  simpanBarangMasukTx,
  type DataBarangMasuk,
  type PelakuBarangMasuk,
} from "../src/features/barang-masuk/server/simpan-tx";
import { GalatApi } from "../src/lib/api";
import { tanggalNomorWIB } from "../src/lib/waktu";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const ACUAN = 850_000;
const ISI_KARTON = 12;

describe("simpan barang masuk di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  const kode = `UJI-BM-${Date.now()}`;
  const produkUji: number[] = [];
  let produkId = 0;
  let produkTanpaAcuan = 0;
  let produkJasa = 0;
  let pcsId = 0;
  let kartonId = 0;
  let cabangId = 0;
  let cabangLain = 0;
  let kodeCabangLain = "";
  let produkBaru = 0;
  let produkNonaktif = 0;
  let adminLain: PelakuBarangMasuk;
  let admin: PelakuBarangMasuk;
  let owner: PelakuBarangMasuk;

  async function buatProdukUji(akhiran: string, data: { kategoriId: number; hargaAcuan: number | null }) {
    const produk = await db.produk.create({
      data: { kode: `${kode}-${akhiran}`, nama: `Produk uji ${akhiran}`, ...data },
    });
    produkUji.push(produk.id);
    return produk.id;
  }

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    const akunAdmin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin", cabangId: { not: null } } });
    const akunOwner = await db.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    cabangId = akunAdmin.cabangId ?? 0;
    admin = { uid: akunAdmin.id, peran: "admin", cabangId, username: akunAdmin.username };
    owner = { uid: akunOwner.id, peran: "owner", cabangId: null, username: akunOwner.username };

    const barang = await db.kategori.findFirstOrThrow({ where: { tipe: "barang" } });
    const jasa = await db.kategori.findFirstOrThrow({ where: { tipe: "jasa" } });
    pcsId = (await db.satuan.findUniqueOrThrow({ where: { nama: "pcs" } })).id;
    kartonId = (await db.satuan.findUniqueOrThrow({ where: { nama: "karton" } })).id;

    produkId = await buatProdukUji("A", { kategoriId: barang.id, hargaAcuan: ACUAN });
    produkTanpaAcuan = await buatProdukUji("B", { kategoriId: barang.id, hargaAcuan: null });
    produkJasa = await buatProdukUji("J", { kategoriId: jasa.id, hargaAcuan: 50_000 });
    for (const id of [produkId, produkTanpaAcuan]) {
      await db.produkSatuan.create({ data: { produkId: id, satuanId: pcsId, isi: 1 } });
    }
    await db.produkSatuan.create({ data: { produkId, satuanId: kartonId, isi: ISI_KARTON } });
    const akunLain = await db.pengguna.findFirstOrThrow({
      where: { peran: "admin", cabangId: { not: null, notIn: [cabangId] } },
      include: { cabang: { select: { kode: true } } },
    });
    cabangLain = akunLain.cabangId ?? 0;
    kodeCabangLain = akunLain.cabang?.kode ?? "";
    adminLain = { uid: akunLain.id, peran: "admin", cabangId: cabangLain, username: akunLain.username };
    produkBaru = await buatProdukUji("C", { kategoriId: barang.id, hargaAcuan: ACUAN });
    produkNonaktif = await buatProdukUji("N", { kategoriId: barang.id, hargaAcuan: ACUAN });
    await db.produk.update({ where: { id: produkNonaktif }, data: { aktif: false } });
    for (const id of [produkBaru, produkNonaktif]) {
      await db.produkSatuan.create({ data: { produkId: id, satuanId: pcsId, isi: 1 } });
    }
    await db.produkSatuan.create({ data: { produkId: produkBaru, satuanId: kartonId, isi: ISI_KARTON, aktif: false } });
    // Stok 0 dengan batas 5 → peringatan aktif sejak awal, supaya penutupannya bisa diuji.
    const stok = await db.stokCabang.create({ data: { produkId, cabangId, jumlah: 0, batasMinimum: 5 } });
    await db.$transaction((tx) => evaluasiPeringatan(tx, stok.id));
  });

  after(async () => {
    if (!db) return;
    const dokumen = await db.barangMasuk.findMany({ where: { pemasok: kode }, select: { id: true } });
    for (const d of dokumen) {
      await db.logAktivitas.deleteMany({ where: { aksi: "barang_masuk_dibuat", detail: { path: "$.id", equals: d.id } } });
    }
    const where = { produkId: { in: produkUji } };
    await db.pengajuanHarga.deleteMany({ where });
    await db.peringatanStok.deleteMany({ where: { stokCabang: where } });
    await db.bukuStok.deleteMany({ where });
    await db.batchStok.deleteMany({ where });
    await db.detailBarangMasuk.deleteMany({ where });
    await db.barangMasuk.deleteMany({ where: { pemasok: kode } });
    await db.riwayatHarga.deleteMany({ where });
    await db.stokCabang.deleteMany({ where });
    await db.produkSatuan.deleteMany({ where });
    await db.produk.deleteMany({ where: { id: { in: produkUji } } });
    await db.$disconnect();
  });

  function dokumen(baris: DataBarangMasuk["baris"]): DataBarangMasuk {
    return { cabangId, pemasok: kode, jenisPemasok: "distributor", tanggalPesan: null, tanggalTerima: new Date(), baris };
  }

  const simpan = (pelaku: PelakuBarangMasuk, data: DataBarangMasuk) =>
    db.$transaction((tx) => simpanBarangMasukTx(tx, pelaku, data));

  async function stokDanSisa(id: number) {
    const stok = await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId: id, cabangId } } });
    const sisa = await db.batchStok.aggregate({ where: { produkId: id, cabangId }, _sum: { sisa: true } });
    return { jumlah: stok.jumlah, totalSisa: sisa._sum.sisa ?? 0 };
  }

  it("2 karton isi 12 @ Rp1.080.000 → batch 24 pcs harga beli 90.000, buku stok +24, peringatan ditutup", async () => {
    const { hasil, event } = await simpan(
      admin,
      dokumen([{ produkId, satuanId: kartonId, jumlah: 2, hargaBeliSatuan: 1_080_000, hargaJual: ACUAN }]),
    );
    assert.match(hasil.nomor, /^BM-[A-Z]+-\d{6}-\d{4}$/);
    assert.deepEqual(hasil.baris, [
      { produkId, jumlahPcs: 24, hargaBeliPcs: "90000", hargaJualBatch: String(ACUAN), statusHarga: "berlaku" },
    ]);
    assert.deepEqual(await stokDanSisa(produkId), { jumlah: 24, totalSisa: 24 });

    const detail = await db.detailBarangMasuk.findFirstOrThrow({ where: { barangMasukId: hasil.id } });
    assert.deepEqual([detail.satuanId, detail.jumlahSatuan, detail.isiSatuan, detail.jumlah], [kartonId, 2, 12, 24]);
    assert.equal(detail.hargaBeli.toNumber(), 90_000);
    const buku = await db.bukuStok.findFirstOrThrow({ where: { refId: hasil.nomor, produkId } });
    assert.deepEqual([buku.tipe, buku.perubahan, buku.saldoAkhir], ["masuk", 24, 24]);

    assert.deepEqual(
      event.map((e) => e.nama),
      ["barang-masuk:baru", "peringatan:ditutup"],
    );
  });

  it("admin input harga beda → batch harga acuan dan pengajuan restock menunggu", async () => {
    const { hasil, event } = await simpan(
      admin,
      dokumen([{ produkId, satuanId: pcsId, jumlah: 20, hargaBeliSatuan: 700_000, hargaJual: 900_000 }]),
    );
    const baris = hasil.baris[0];
    assert.equal(baris?.hargaJualBatch, String(ACUAN));
    assert.equal(baris?.statusHarga, "menunggu");
    const pengajuan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: baris?.pengajuanId ?? 0 } });
    assert.deepEqual(
      [pengajuan.tipe, pengajuan.status, pengajuan.hargaLama.toNumber(), pengajuan.hargaBaru.toNumber()],
      ["restock", "menunggu", ACUAN, 900_000],
    );
    assert.equal(pengajuan.alasan, `Harga baru dari ${hasil.nomor}`);
    const keOwner = event.find((e) => e.nama === "pengajuan:baru");
    assert.deepEqual(keOwner?.ruang, "owner");
    const produk = await db.produk.findUniqueOrThrow({ where: { id: produkId } });
    assert.equal(produk.hargaAcuan?.toNumber(), ACUAN);
  });

  it("owner input harga beda → batch harga baru, harga acuan dan riwayat harga diperbarui", async () => {
    const { hasil } = await simpan(
      owner,
      dokumen([{ produkId, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 700_000, hargaJual: 950_000 }]),
    );
    assert.equal(hasil.baris[0]?.hargaJualBatch, "950000");
    assert.equal(hasil.baris[0]?.pengajuanId, undefined);
    const produk = await db.produk.findUniqueOrThrow({ where: { id: produkId } });
    assert.equal(produk.hargaAcuan?.toNumber(), 950_000);
    assert.equal(await db.riwayatHarga.count({ where: { produkId, harga: 950_000 } }), 1);
  });

  it("admin, produk tanpa harga acuan → batch harga input, pengajuan restock, acuan tetap kosong", async () => {
    const { hasil } = await simpan(
      admin,
      dokumen([{ produkId: produkTanpaAcuan, satuanId: pcsId, jumlah: 3, hargaBeliSatuan: 10_000, hargaJual: 15_000 }]),
    );
    const baris = hasil.baris[0];
    assert.equal(baris?.hargaJualBatch, "15000");
    assert.equal(baris?.statusHarga, "menunggu");
    const pengajuan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: baris?.pengajuanId ?? 0 } });
    assert.deepEqual(
      [pengajuan.tipe, pengajuan.status, pengajuan.hargaLama.toNumber(), pengajuan.hargaBaru.toNumber()],
      ["restock", "menunggu", 15_000, 15_000],
    );
    const produk = await db.produk.findUniqueOrThrow({ where: { id: produkTanpaAcuan } });
    assert.equal(produk.hargaAcuan, null);
    assert.equal(await db.riwayatHarga.count({ where: { produkId: produkTanpaAcuan } }), 0);
  });

  it("owner, produk tanpa harga acuan → harga input berlaku dan langsung menjadi harga acuan", async () => {
    const { hasil } = await simpan(
      owner,
      dokumen([{ produkId: produkTanpaAcuan, satuanId: pcsId, jumlah: 2, hargaBeliSatuan: 10_000, hargaJual: 16_000 }]),
    );
    assert.equal(hasil.baris[0]?.statusHarga, "berlaku");
    assert.equal(hasil.baris[0]?.pengajuanId, undefined);
    const produk = await db.produk.findUniqueOrThrow({ where: { id: produkTanpaAcuan } });
    assert.equal(produk.hargaAcuan?.toNumber(), 16_000);
  });

  it("produk jasa → 422 per baris dan tidak ada yang tersimpan", async () => {
    const sebelum = await db.barangMasuk.count({ where: { pemasok: kode } });
    await assert.rejects(
      simpan(
        admin,
        dokumen([
          { produkId, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: 950_000 },
          { produkId: produkJasa, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: 1 },
        ]),
      ),
      (galat: unknown) =>
        galat instanceof GalatApi && galat.status === 422 && galat.detail?.["baris.1.produkId"] !== undefined,
    );
    assert.equal(await db.barangMasuk.count({ where: { pemasok: kode } }), sebelum);
  });

  it("satuan yang bukan milik produk → 422 pada kolom satuan", async () => {
    await assert.rejects(
      simpan(admin, dokumen([{ produkId: produkTanpaAcuan, satuanId: kartonId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: 1 }])),
      (galat: unknown) => galat instanceof GalatApi && galat.detail?.["baris.0.satuanId"] !== undefined,
    );
  });

  it("dua dokumen bersamaan di cabang yang sama → nomor berbeda dan berurutan, stok tetap konsisten", async () => {
    const satuBaris = dokumen([{ produkId, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: 950_000 }]);
    const sebelum = await stokDanSisa(produkId);
    const [a, b] = await Promise.all([simpan(admin, satuBaris), simpan(admin, satuBaris)]);
    const urut = [a.hasil.nomor, b.hasil.nomor].map((n) => Number(n.slice(-4))).sort((x, y) => x - y);
    assert.equal(urut[1], (urut[0] ?? 0) + 1);
    const sesudah = await stokDanSisa(produkId);
    assert.equal(sesudah.jumlah, sebelum.jumlah + 2);
    assert.equal(sesudah.totalSisa, sesudah.jumlah);
  });

  const tolakDiBaris = (kolom: string) => (galat: unknown) =>
    galat instanceof GalatApi && galat.status === 422 && galat.detail?.[kolom] !== undefined;

  async function nomorTerakhir(cabang: number): Promise<number> {
    const baris = await db.$queryRaw<{ terakhir: number }[]>`
      SELECT terakhir FROM nomor_urut WHERE jenis = 'BM' AND cabang_id = ${cabang} ORDER BY tanggal DESC LIMIT 1`;
    return baris[0]?.terakhir ?? 0;
  }

  it("P02-2-01/02/08: 20 pcs di cabang lain → nomor cabang itu, batch barang_masuk, buku +20, stok baru ikut batas cabang lain", async () => {
    const tanggalTerima = new Date(Date.now() - 60_000);
    const data = { ...dokumen([{ produkId, satuanId: pcsId, jumlah: 20, hargaBeliSatuan: 700_000, hargaJual: ACUAN }]) };
    // Tanggal di nomor mengikuti waktu pencatatan (ambilNomorBerikut memakai sekarang), bukan tanggal terima.
    // Keduanya dicek supaya tes tidak gagal bila tengah malam WIB lewat saat simpan berjalan.
    const sebelum = new Date();
    const { hasil } = await simpan(adminLain, { ...data, cabangId: cabangLain, tanggalTerima });
    const awalan = [sebelum, new Date()].map((w) => `BM-${kodeCabangLain}-${tanggalNomorWIB(w)}-`);
    assert.ok(awalan.some((a) => hasil.nomor.startsWith(a)), hasil.nomor);

    const stok = await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId, cabangId: cabangLain } } });
    // Baris stok belum ada di cabang ini: batas minimum diambil dari cabang lain (5), bukan 0.
    assert.deepEqual([stok.jumlah, stok.batasMinimum], [20, 5]);
    const batch = await db.batchStok.findMany({ where: { produkId, cabangId: cabangLain } });
    assert.equal(batch.length, 1);
    assert.deepEqual([batch[0]?.sumber, batch[0]?.jumlahAwal, batch[0]?.sisa], ["barang_masuk", 20, 20]);
    assert.equal(batch[0]?.tanggalMasuk.getTime(), tanggalTerima.getTime());
    const buku = await db.bukuStok.findMany({ where: { refId: hasil.nomor } });
    assert.deepEqual(buku.map((b) => [b.tipe, b.perubahan]), [["masuk", 20]]);
    const log = await db.logAktivitas.count({ where: { aksi: "barang_masuk_dibuat", detail: { path: "$.id", equals: hasil.id } } });
    assert.equal(log, 1);
  });

  it("P02-2-08: produk tanpa stok di cabang mana pun → baris stok dibuat dengan batas minimum 0", async () => {
    await simpan(admin, dokumen([{ produkId: produkBaru, satuanId: pcsId, jumlah: 3, hargaBeliSatuan: 1, hargaJual: ACUAN }]));
    const stok = await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId: produkBaru, cabangId } } });
    assert.deepEqual([stok.jumlah, stok.batasMinimum], [3, 0]);
  });

  it("P02-2-10: satuan nonaktif → 422 pada kolom satuan baris itu", async () => {
    const baris = { produkId: produkBaru, satuanId: kartonId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: ACUAN };
    await assert.rejects(simpan(admin, dokumen([baris])), tolakDiBaris("baris.0.satuanId"));
  });

  it("P02-2-11: produk nonaktif → 422 dan tidak ada yang tersimpan", async () => {
    const baris = { produkId: produkNonaktif, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: ACUAN };
    await assert.rejects(simpan(admin, dokumen([baris])), tolakDiBaris("baris.0.produkId"));
    assert.equal(await db.batchStok.count({ where: { produkId: produkNonaktif } }), 0);
    assert.equal(await db.stokCabang.count({ where: { produkId: produkNonaktif } }), 0);
  });

  it("P02-2-12: 3 baris, baris ke-3 gagal → seluruh dokumen batal termasuk nomornya", async () => {
    const nomorSebelum = await nomorTerakhir(cabangId);
    const batchSebelum = await db.batchStok.count({ where: { produkId: { in: produkUji } } });
    const stokSebelum = await stokDanSisa(produkId);
    const baris = [
      { produkId, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: ACUAN },
      { produkId: produkBaru, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: ACUAN },
      { produkId: produkJasa, satuanId: pcsId, jumlah: 1, hargaBeliSatuan: 1, hargaJual: 1 },
    ];
    await assert.rejects(simpan(admin, dokumen(baris)), tolakDiBaris("baris.2.produkId"));
    assert.equal(await nomorTerakhir(cabangId), nomorSebelum);
    assert.equal(await db.batchStok.count({ where: { produkId: { in: produkUji } } }), batchSebelum);
    assert.deepEqual(await stokDanSisa(produkId), stokSebelum);
  });
});
