// Tes stok opname terhadap MySQL sungguhan (kriteria selesai docs/prd/05-stok-opname.md). Hanya jalan kalau
// DATABASE_URL_UJI diisi (database yang sudah di-migrate dan di-seed, JANGAN database produksi).
// Data uji dibuat sendiri di kategori uji lalu dihapus lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { buatOpnameTx, hapusItemTx, muatProdukTx, simpanItemTx } from "../src/features/opname/server/draf-tx";
import { finalisasiOpnameTx } from "../src/features/opname/server/finalisasi-tx";
import { kembalikanOpnameTx, kirimOpnameTx } from "../src/features/opname/server/status-tx";
import type { InputItemOpname, PelakuOpname } from "../src/features/opname/tipe";
import { cekInvarian } from "../src/features/stok/fifo";
import { kurangiStokFifo } from "../src/features/stok/mutasi";
import { GalatApi } from "../src/lib/api";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const HARGA_BELI = 400_000;
const HARGA_JUAL = 500_000;
const HARGA_ACUAN_BARU = 75_000;
const SATU_HARI_MS = 24 * 60 * 60 * 1000;
const HARGA_JUAL_CABANG = 111_000;
const HARGA_BELI_CABANG = 90_000;
const HARGA_JUAL_LAIN = 222_000;
const HARGA_BELI_LAIN = 180_000;
const SELISIH_WAKTU_MAKS_MS = 5_000;

describe("stok opname di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  const kode = `UJI-OP-${Date.now()}`;
  let kategoriId = 0;
  let kategoriJasa = 0;
  let kodeCabang = "";
  let cabangId = 0;
  let cabangLain = 0;
  let admin: PelakuOpname;
  let adminLain: PelakuOpname;
  let owner: PelakuOpname;
  const produk: Record<"a" | "b" | "c" | "d" | "e" | "f" | "g" | "jasa" | "nonaktif", number> = {
    a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, jasa: 0, nonaktif: 0,
  };
  const batchA: { tua: number; muda: number } = { tua: 0, muda: 0 };
  const opnameUji: number[] = [];
  let logAwal = 0;

  async function buatProduk(huruf: string, hargaAcuan: number | null): Promise<number> {
    const p = await db.produk.create({
      data: { kode: `${kode}-${huruf}`, nama: `Produk ${huruf} ${kode}`, kategoriId, hargaAcuan },
    });
    return p.id;
  }

  /** Data awal langsung ke tabel: batch dan stok_cabang yang konsisten (jumlah = total sisa). */
  async function isiStok(produkId: number, sisaPerBatch: number[], batas = 0): Promise<number[]> {
    const id: number[] = [];
    for (const [i, sisa] of sisaPerBatch.entries()) {
      const b = await db.batchStok.create({
        data: {
          produkId,
          cabangId,
          hargaBeli: HARGA_BELI,
          hargaJual: HARGA_JUAL,
          jumlahAwal: sisa,
          sisa,
          tanggalMasuk: new Date(Date.now() - (sisaPerBatch.length - i) * SATU_HARI_MS),
        },
      });
      id.push(b.id);
    }
    const jumlah = sisaPerBatch.reduce((n, s) => n + s, 0);
    await db.stokCabang.create({ data: { produkId, cabangId, jumlah, batasMinimum: batas } });
    return id;
  }

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    logAwal = (await db.logAktivitas.aggregate({ _max: { id: true } }))._max.id ?? 0;
    const akunAdmin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin", cabangId: { not: null } } });
    const akunOwner = await db.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    cabangId = akunAdmin.cabangId ?? 0;
    cabangLain = (await db.cabang.findFirstOrThrow({ where: { id: { not: cabangId } } })).id;
    kodeCabang = (await db.cabang.findUniqueOrThrow({ where: { id: cabangId } })).kode;
    admin = { uid: akunAdmin.id, peran: "admin", cabangId };
    adminLain = { uid: akunAdmin.id, peran: "admin", cabangId: cabangLain };
    owner = { uid: akunOwner.id, peran: "owner", cabangId: null };

    const terbuka = await db.stokOpname.findFirst({ where: { cabangId, status: { in: ["DRAFT", "SUBMITTED"] } } });
    assert.equal(terbuka, null, `Cabang ${cabangId} masih punya opname terbuka ${terbuka?.nomor}; selesaikan dulu sebelum tes`);

    kategoriId = (await db.kategori.create({ data: { nama: kode, tipe: "barang" } })).id;
    produk.a = await buatProduk("A", HARGA_JUAL);
    produk.b = await buatProduk("B", HARGA_JUAL);
    produk.c = await buatProduk("C", HARGA_JUAL);
    produk.d = await buatProduk("D", HARGA_JUAL);
    produk.e = await buatProduk("E", null);
    produk.f = await buatProduk("F", null);
    produk.g = await buatProduk("G", HARGA_JUAL);
    produk.nonaktif = await buatProduk("N", HARGA_JUAL);
    await db.produk.update({ where: { id: produk.nonaktif }, data: { aktif: false } });
    kategoriJasa = (await db.kategori.create({ data: { nama: `${kode}-jasa`, tipe: "jasa" } })).id;
    produk.jasa = (
      await db.produk.create({ data: { kode: `${kode}-J`, nama: `Jasa ${kode}`, kategoriId: kategoriJasa, hargaAcuan: HARGA_JUAL } })
    ).id;
    [batchA.tua, batchA.muda] = await isiStok(produk.a, [4, 6], 8);
    await isiStok(produk.b, [10]);
    await isiStok(produk.c, [5]);
    await isiStok(produk.d, [3]);
  });

  after(async () => {
    if (!db) return;
    const where = { produkId: { in: Object.values(produk) } };
    await db.peringatanStok.deleteMany({ where: { stokCabang: where } });
    await db.bukuStok.deleteMany({ where });
    await db.batchStok.deleteMany({ where });
    await db.stokCabang.deleteMany({ where });
    await db.detailOpname.deleteMany({ where: { opnameId: { in: opnameUji } } });
    await db.stokOpname.deleteMany({ where: { id: { in: opnameUji } } });
    await db.produk.deleteMany({ where: { id: { in: Object.values(produk) } } });
    await db.kategori.deleteMany({ where: { id: { in: [kategoriId, kategoriJasa] } } });
    await db.logAktivitas.deleteMany({ where: { id: { gt: logAwal }, entitas: "stok_opname" } });
    await db.$disconnect();
  });

  const buat = () => db.$transaction((tx) => buatOpnameTx(tx, admin));
  const muat = (id: number) => db.$transaction((tx) => muatProdukTx(tx, admin, id, { kategoriId }));
  const simpan = (id: number, baris: InputItemOpname[], pelaku = admin) =>
    db.$transaction((tx) => simpanItemTx(tx, pelaku, id, { baris }));
  const kirim = (id: number) => db.$transaction((tx) => kirimOpnameTx(tx, admin, id));
  const kembalikan = (id: number) => db.$transaction((tx) => kembalikanOpnameTx(tx, owner, id, { catatan: "Hitung ulang rak B" }));
  const finalisasi = (id: number) => db.$transaction((tx) => finalisasiOpnameTx(tx, owner, id));
  const jual = (produkId: number, jumlah: number) =>
    db.$transaction((tx) => kurangiStokFifo(tx, owner, { produkId, cabangId, jumlah, tipe: "jual", refId: kode }));
  const stok = async (produkId: number) =>
    (await db.stokCabang.findUniqueOrThrow({ where: { produkId_cabangId: { produkId, cabangId } } })).jumlah;
  const status = async (id: number) => (await db.stokOpname.findUniqueOrThrow({ where: { id } })).status;

  async function galatDari(janji: Promise<unknown>): Promise<GalatApi> {
    try {
      await janji;
    } catch (e) {
      if (e instanceof GalatApi) return e;
      throw e;
    }
    assert.fail("seharusnya ditolak");
  }

  async function invarian(produkId: number): Promise<string[]> {
    const batch = await db.batchStok.findMany({ where: { produkId, cabangId }, select: { id: true, sisa: true, jumlahAwal: true } });
    return cekInvarian(`produk ${produkId}`, await stok(produkId), batch);
  }

  it("snapshot lama tidak meloloskan opname kedua: cek opname terbuka memakai locking read", async () => {
    // Transaksi kedua sudah punya snapshot (REPEATABLE READ) sebelum opname pertama di-commit. SELECT biasa akan
    // membaca snapshot itu dan tidak melihat opname pertama, walau kunci nomor_urut sudah membuatnya bergiliran.
    let snapshotDiambil: () => void = () => {};
    let lanjutkan: () => void = () => {};
    const sudahAdaSnapshot = new Promise<void>((r) => (snapshotDiambil = r));
    const gerbang = new Promise<void>((r) => (lanjutkan = r));
    const kedua = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT COUNT(*) AS jumlah FROM stok_opname`;
        snapshotDiambil();
        await gerbang;
        return buatOpnameTx(tx, admin);
      },
      { timeout: 15_000 },
    );
    await sudahAdaSnapshot;
    const pertama = await buat();
    opnameUji.push(pertama.hasil.id);
    lanjutkan();

    const [hasilKedua] = await Promise.allSettled([kedua]);
    if (hasilKedua.status === "fulfilled") opnameUji.push(hasilKedua.value.hasil.id);
    try {
      const alasan = hasilKedua.status === "rejected" ? hasilKedua.reason : null;
      assert.ok(alasan instanceof GalatApi, "opname kedua seharusnya ditolak");
      assert.equal(alasan.status, 409);
      assert.equal(alasan.detail?.opnameId, String(pertama.hasil.id));
      assert.equal(await db.stokOpname.count({ where: { cabangId, status: { in: ["DRAFT", "SUBMITTED"] } } }), 1);
    } finally {
      // Tes berikutnya butuh cabang tanpa opname terbuka, juga saat tes ini gagal.
      await db.stokOpname.deleteMany({ where: { id: { in: opnameUji } } });
    }
  });

  let opnameId = 0;

  it("buat → DRAFT bernomor OP; opname kedua di cabang yang sama → 409 dengan id opname terbuka", async () => {
    // Dua admin menekan Buat bersamaan: hanya satu yang jadi, yang lain 409 (bergiliran lewat kunci nomor_urut).
    const serentak = await Promise.allSettled([buat(), buat()]);
    const jadi = serentak.filter((h) => h.status === "fulfilled").map((h) => h.value);
    const tolak = serentak.filter((h) => h.status === "rejected").map((h) => h.reason as unknown);
    assert.equal(jadi.length, 1, "hanya satu opname yang boleh terbuat");
    assert.equal(tolak.length, 1);
    assert.ok(tolak[0] instanceof GalatApi && tolak[0].status === 409, String(tolak[0]));
    const { hasil } = jadi[0];
    opnameId = hasil.id;
    opnameUji.push(hasil.id);
    assert.equal(hasil.status, "DRAFT");
    assert.match(hasil.nomor, new RegExp(`^OP-${kodeCabang}-\\d{6}-\\d{4}$`));

    const galat = await galatDari(buat());
    assert.equal(galat.status, 409);
    assert.equal(galat.detail?.opnameId, String(opnameId));
  });

  it("muat per kategori → stok sistem terkini; muat ulang melewati produk yang sudah ada", async () => {
    assert.deepEqual(await muat(opnameId), { ditambah: 7, dilewati: 0 });
    assert.deepEqual(await muat(opnameId), { ditambah: 0, dilewati: 7 });
    await db.$transaction((tx) => hapusItemTx(tx, admin, opnameId, produk.f));
    await db.$transaction((tx) => hapusItemTx(tx, admin, opnameId, produk.g));
    const satu = await db.$transaction((tx) => muatProdukTx(tx, admin, opnameId, { produkId: produk.a }));
    assert.deepEqual(satu, { ditambah: 0, dilewati: 1 });
    const a = await db.detailOpname.findFirstOrThrow({ where: { opnameId, produkId: produk.a } });
    assert.equal(a.stokSistem, 10);
    assert.equal(a.selisih, 0);
  });

  it("admin cabang lain tidak bisa mengisi draf → 403", async () => {
    const galat = await galatDari(simpan(opnameId, [{ produkId: produk.a, stokFisik: 1 }], adminLain));
    assert.equal(galat.status, 403);
  });

  it("kirim dengan selisih tanpa alasan → 422 berisi daftar produk", async () => {
    await db.$transaction((tx) => hapusItemTx(tx, admin, opnameId, produk.d));
    await db.$transaction((tx) => hapusItemTx(tx, admin, opnameId, produk.e));
    await simpan(opnameId, [
      { produkId: produk.a, stokFisik: 8 },
      { produkId: produk.b, stokFisik: 13 },
    ]);
    const a = await db.detailOpname.findFirstOrThrow({ where: { opnameId, produkId: produk.a } });
    assert.deepEqual([a.stokSistem, a.stokFisik, a.selisih], [10, 8, -2], "selisih dihitung server");
    const galat = await galatDari(kirim(opnameId));
    assert.equal(galat.status, 422);
    assert.deepEqual(Object.keys(galat.detail ?? {}).sort(), [`produk.${produk.a}`, `produk.${produk.b}`].sort());
    assert.equal(await status(opnameId), "DRAFT");
  });

  it("kirim lengkap → SUBMITTED dan event ke owner; draf terkunci; owner mengembalikan dengan catatan", async () => {
    await simpan(opnameId, [
      { produkId: produk.a, stokFisik: 8, alasanSelisih: "hilang" },
      { produkId: produk.b, stokFisik: 13, alasanSelisih: "salah_catat", keteranganSelisih: "Tertukar dengan rak sebelah" },
    ]);
    const { hasil, event } = await kirim(opnameId);
    assert.equal(event[0]?.nama, "opname:dikirim");
    assert.equal(event[0]?.ruang, "owner");
    assert.deepEqual(event[0]?.data, { id: opnameId, nomor: hasil.nomor, cabangId, jumlahSelisih: 2 });

    const terkunci = await galatDari(simpan(opnameId, [{ produkId: produk.a, stokFisik: 9 }]));
    assert.equal(terkunci.status, 409);
    assert.equal(terkunci.detail?.status, "SUBMITTED");
    const hapusTerkunci = await galatDari(db.$transaction((tx) => hapusItemTx(tx, admin, opnameId, produk.c)));
    assert.equal(hapusTerkunci.status, 409);
    assert.equal(hapusTerkunci.detail?.status, "SUBMITTED");

    const kembali = await kembalikan(opnameId);
    assert.equal(kembali.hasil.status, "DRAFT");
    assert.equal(kembali.event[0]?.nama, "opname:diputuskan");
    assert.equal(kembali.event[0]?.ruang, `cabang:${cabangId}`);
    const tersimpan = await db.stokOpname.findUniqueOrThrow({ where: { id: opnameId } });
    assert.equal(tersimpan.catatanOwner, "Hitung ulang rak B");
    await kirim(opnameId);
  });

  it("sistem 10 fisik 8, 1 pcs terjual, fisik 13 di produk lain; finalisasi dua tab → satu berhasil, satu 409", async () => {
    await jual(produk.a, 1);
    const hasil = await Promise.allSettled([finalisasi(opnameId), finalisasi(opnameId)]);
    const berhasil = hasil.filter((h) => h.status === "fulfilled");
    const gagal = hasil.filter((h) => h.status === "rejected");
    assert.equal(berhasil.length, 1);
    assert.equal(gagal.length, 1);
    const alasan = gagal[0]?.status === "rejected" ? gagal[0].reason : null;
    assert.ok(alasan instanceof GalatApi);
    assert.equal(alasan.status, 409);

    const sukses = berhasil[0]?.status === "fulfilled" ? berhasil[0].value : null;
    const namaEvent = sukses?.event.map((e) => e.nama) ?? [];
    assert.ok(namaEvent.includes("peringatan:baru"), "stok A 7 ≤ batas 8 harus membuka peringatan");
    assert.equal(namaEvent.at(-1), "opname:diputuskan");
    assert.equal(await status(opnameId), "FINALIZED");
  });

  it("hasil koreksi: A 9 − 2 = 7 dari batch tertua; B jadi 13 lewat batch penyesuaian; invarian tetap", async () => {
    const opname = await db.stokOpname.findUniqueOrThrow({ where: { id: opnameId } });
    assert.equal(await stok(produk.a), 7);
    assert.equal((await db.batchStok.findUniqueOrThrow({ where: { id: batchA.tua } })).sisa, 1);
    assert.equal((await db.batchStok.findUniqueOrThrow({ where: { id: batchA.muda } })).sisa, 6);
    const bukuA = await db.bukuStok.findMany({ where: { produkId: produk.a, tipe: "opname" } });
    assert.deepEqual(
      bukuA.map((b) => [b.batchId, b.perubahan, b.refId]),
      [[batchA.tua, -2, opname.nomor]],
    );

    assert.equal(await stok(produk.b), 13);
    const penyesuaian = await db.batchStok.findFirstOrThrow({ where: { produkId: produk.b, sumber: "opname" } });
    assert.equal(penyesuaian.opnameId, opnameId);
    assert.equal(penyesuaian.detailBarangMasukId, null);
    assert.equal(penyesuaian.jumlahAwal, 3);
    assert.equal(penyesuaian.hargaJual.toNumber(), HARGA_JUAL);
    assert.equal(penyesuaian.hargaBeli.toNumber(), HARGA_BELI);
    assert.ok(opname.finalizedAt);
    assert.equal(opname.finalizedBy, owner.uid);
    const jarak = Math.abs(penyesuaian.tanggalMasuk.getTime() - opname.finalizedAt.getTime());
    assert.ok(jarak < SELISIH_WAKTU_MAKS_MS, "tanggal masuk batch penyesuaian = waktu finalisasi");
    const logFinal = await db.logAktivitas.findMany({ where: { id: { gt: logAwal }, aksi: "opname_difinalisasi" } });
    const logOpnameIni = logFinal.filter((l) => JSON.stringify(l.detail).includes(`"nomor":"${opname.nomor}"`));
    assert.equal(logOpnameIni.length, 1, "dua tab finalisasi hanya mencatat satu log");
    const batchB = await db.batchStok.findMany({ where: { produkId: produk.b }, orderBy: [{ tanggalMasuk: "asc" }, { id: "asc" }] });
    assert.equal(batchB.at(-1)?.id, penyesuaian.id, "batch penyesuaian dijual paling akhir");

    const detail = await db.detailOpname.findMany({ where: { opnameId }, orderBy: { produkId: "asc" } });
    assert.deepEqual(
      detail.map((d) => [d.produkId, d.stockBeforeAdjustment]),
      [[produk.a, 9], [produk.b, 10], [produk.c, 5]],
    );
    for (const p of [produk.a, produk.b, produk.c]) assert.deepEqual(await invarian(p), []);
    const peringatan = await db.peringatanStok.findFirst({ where: { stokCabang: { produkId: produk.a, cabangId }, status: "aktif" } });
    assert.ok(peringatan);
  });

  let opnameKedua = 0;

  it("finalisasi yang membuat stok negatif → 422, tetap SUBMITTED, stok tidak berubah", async () => {
    opnameKedua = (await buat()).hasil.id;
    opnameUji.push(opnameKedua);
    await simpan(opnameKedua, [{ produkId: produk.d, stokFisik: 1, alasanSelisih: "rusak" }]);
    await kirim(opnameKedua);
    await jual(produk.d, 3);

    const galat = await galatDari(finalisasi(opnameKedua));
    assert.equal(galat.status, 422);
    assert.ok(galat.detail?.[`produk.${produk.d}`]);
    assert.equal(await status(opnameKedua), "SUBMITTED");
    assert.equal(await stok(produk.d), 0);
    assert.equal(await db.bukuStok.count({ where: { produkId: produk.d, tipe: "opname" } }), 0);
    const d = await db.detailOpname.findFirstOrThrow({ where: { opnameId: opnameKedua } });
    assert.equal(d.stockBeforeAdjustment, null);
  });

  it("selisih plus tanpa harga acuan dan tanpa batch di cabang → 422; setelah acuan diisi → batch dan stok baru", async () => {
    await kembalikan(opnameKedua);
    await db.$transaction((tx) => hapusItemTx(tx, admin, opnameKedua, produk.d));
    await simpan(opnameKedua, [{ produkId: produk.e, stokFisik: 2, alasanSelisih: "salah_catat" }]);
    await kirim(opnameKedua);

    const galat = await galatDari(finalisasi(opnameKedua));
    assert.equal(galat.status, 422);
    assert.match(galat.detail?.[`produk.${produk.e}`] ?? "", /isi harga acuan produk dulu/);
    assert.equal(await status(opnameKedua), "SUBMITTED");

    await db.produk.update({ where: { id: produk.e }, data: { hargaAcuan: HARGA_ACUAN_BARU } });
    await finalisasi(opnameKedua);
    assert.equal(await stok(produk.e), 2);
    const batch = await db.batchStok.findFirstOrThrow({ where: { produkId: produk.e } });
    assert.equal(batch.hargaJual.toNumber(), HARGA_ACUAN_BARU);
    assert.equal(batch.hargaBeli.toNumber(), 0);
    assert.deepEqual(await invarian(produk.e), []);
  });

  it("opname final tidak bisa dikembalikan atau difinalisasi lagi → 409 dengan status", async () => {
    const galat = await galatDari(kembalikan(opnameId));
    assert.equal(galat.status, 409);
    assert.equal(galat.detail?.status, "FINALIZED");
    assert.equal((await galatDari(finalisasi(opnameId))).status, 409);
  });

  it("tanpa harga acuan: harga jual dari batch terbaru cabang yang sama, harga beli dari batch terbaru mana pun", async () => {
    await db.batchStok.create({
      data: {
        produkId: produk.f, cabangId, hargaBeli: HARGA_BELI_CABANG, hargaJual: HARGA_JUAL_CABANG,
        jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date(Date.now() - 2 * SATU_HARI_MS),
      },
    });
    await db.stokCabang.create({ data: { produkId: produk.f, cabangId, jumlah: 1 } });
    await db.batchStok.create({
      data: {
        produkId: produk.f, cabangId: cabangLain, hargaBeli: HARGA_BELI_LAIN, hargaJual: HARGA_JUAL_LAIN,
        jumlahAwal: 1, sisa: 1, tanggalMasuk: new Date(Date.now() - SATU_HARI_MS),
      },
    });
    await db.stokCabang.create({ data: { produkId: produk.f, cabangId: cabangLain, jumlah: 1 } });

    const id = (await buat()).hasil.id;
    opnameUji.push(id);
    await db.$transaction((tx) => muatProdukTx(tx, admin, id, { produkId: produk.f }));
    await simpan(id, [{ produkId: produk.f, stokFisik: 3, alasanSelisih: "salah_catat" }]);
    await kirim(id);
    await finalisasi(id);

    assert.equal(await stok(produk.f), 3);
    const penyesuaian = await db.batchStok.findFirstOrThrow({ where: { produkId: produk.f, sumber: "opname" } });
    assert.equal(penyesuaian.cabangId, cabangId);
    assert.equal(penyesuaian.jumlahAwal, 2);
    assert.equal(penyesuaian.hargaJual.toNumber(), HARGA_JUAL_CABANG);
    assert.equal(penyesuaian.hargaBeli.toNumber(), HARGA_BELI_LAIN);
    assert.deepEqual(await invarian(produk.f), []);
  });

  it("kirim tanpa baris → 422; muat semua → hanya produk barang aktif, produk tanpa stok di cabang = 0", async () => {
    const id = (await buat()).hasil.id;
    opnameUji.push(id);
    assert.equal((await galatDari(kirim(id))).status, 422);

    const hasil = await db.$transaction((tx) => muatProdukTx(tx, admin, id, { semua: true }));
    const harapan = await db.produk.count({ where: { aktif: true, kategori: { tipe: "barang" } } });
    assert.deepEqual(hasil, { ditambah: harapan, dilewati: 0 });

    const baris = await db.detailOpname.findMany({
      where: { opnameId: id },
      select: { produkId: true, stokSistem: true, stokFisik: true, produk: { select: { aktif: true, kategori: { select: { tipe: true } } } } },
    });
    const idBaris = new Set(baris.map((b) => b.produkId));
    assert.ok(idBaris.has(produk.g));
    assert.ok(!idBaris.has(produk.jasa), "produk jasa tidak dimuat");
    assert.ok(!idBaris.has(produk.nonaktif), "produk nonaktif tidak dimuat");
    assert.ok(baris.every((b) => b.produk.aktif && b.produk.kategori.tipe === "barang"));
    assert.equal(baris.find((b) => b.produkId === produk.g)?.stokSistem, 0);

    const stokCabang = await db.stokCabang.findMany({ where: { cabangId }, select: { produkId: true, jumlah: true } });
    const jumlahPerProduk = new Map(stokCabang.map((s) => [s.produkId, s.jumlah]));
    const tidakCocok = baris.filter((b) => b.stokSistem !== (jumlahPerProduk.get(b.produkId) ?? 0) || b.stokFisik !== b.stokSistem);
    assert.deepEqual(tidakCocok, []);
  });
});
