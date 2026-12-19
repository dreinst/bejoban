// Tes pengajuan harga dan tinjauan terhadap MySQL sungguhan. Hanya jalan kalau DATABASE_URL_UJI diisi (database
// yang sudah di-migrate dan di-seed, JANGAN database produksi). Data uji dibuat sendiri lalu dihapus lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { ajukanHargaTx, putuskanPengajuanTx } from "../src/features/harga/server/pengajuan-tx";
import { catatUntukDitinjau, tandaiTinjauanTx } from "../src/features/harga/server/tinjauan";
import type { InputAjukanHarga, PelakuHarga } from "../src/features/harga/tipe";
import { GalatApi } from "../src/lib/api";

const urlUji = process.env.DATABASE_URL_UJI ?? "";
const HARGA_BELI = 900_000;
const HARGA_JUAL = 1_000_000;
const DISKON = 50_000;

describe("pengajuan harga dan tinjauan di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  const kode = `UJI-HG-${Date.now()}`;
  let produkId = 0;
  let produkTanpaAcuan = 0;
  let batchTanpaAcuan = 0;
  let cabangAdmin = 0;
  let cabangLain = 0;
  let admin: PelakuHarga;
  let owner: PelakuHarga;
  const batch: Record<"lama" | "baru" | "habis" | "lain", number> = { lama: 0, baru: 0, habis: 0, lain: 0 };
  const transaksiUji: number[] = [];
  let logAwal = 0;

  async function buatBatch(cabangId: number, sisa: number): Promise<number> {
    const b = await db.batchStok.create({
      data: {
        produkId,
        cabangId,
        hargaBeli: HARGA_BELI,
        hargaJual: HARGA_JUAL,
        jumlahAwal: Math.max(sisa, 1),
        sisa,
        tanggalMasuk: new Date(),
        sumber: "barang_masuk",
      },
    });
    return b.id;
  }

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    logAwal = (await db.logAktivitas.aggregate({ _max: { id: true } }))._max.id ?? 0;
    const akunAdmin = await db.pengguna.findFirstOrThrow({ where: { peran: "admin", cabangId: { not: null } } });
    const akunOwner = await db.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    cabangAdmin = akunAdmin.cabangId ?? 0;
    cabangLain = (await db.cabang.findFirstOrThrow({ where: { id: { not: cabangAdmin } } })).id;
    admin = { uid: akunAdmin.id, peran: "admin", cabangId: cabangAdmin, username: akunAdmin.username };
    owner = { uid: akunOwner.id, peran: "owner", cabangId: null, username: akunOwner.username };

    const kategori = await db.kategori.findFirstOrThrow({ where: { tipe: "barang" } });
    const produk = await db.produk.create({
      data: { kode, nama: `Produk uji ${kode}`, kategoriId: kategori.id, hargaAcuan: HARGA_JUAL, aktif: false },
    });
    produkId = produk.id;
    batch.lama = await buatBatch(cabangAdmin, 4);
    batch.baru = await buatBatch(cabangAdmin, 10);
    batch.habis = await buatBatch(cabangAdmin, 0);
    batch.lain = await buatBatch(cabangLain, 5);

    const tanpaAcuan = await db.produk.create({
      data: { kode: `${kode}-NA`, nama: `Produk uji tanpa acuan ${kode}`, kategoriId: kategori.id, aktif: false },
    });
    produkTanpaAcuan = tanpaAcuan.id;
    const b = await db.batchStok.create({
      data: {
        produkId: produkTanpaAcuan,
        cabangId: cabangAdmin,
        hargaBeli: HARGA_BELI,
        hargaJual: HARGA_JUAL,
        jumlahAwal: 3,
        sisa: 3,
        tanggalMasuk: new Date(),
        sumber: "barang_masuk",
      },
    });
    batchTanpaAcuan = b.id;
  });

  after(async () => {
    if (!db) return;
    await db.tinjauanTransaksi.deleteMany({ where: { transaksiId: { in: transaksiUji } } });
    await db.transaksi.deleteMany({ where: { id: { in: transaksiUji } } });
    const semuaProduk = { in: [produkId, produkTanpaAcuan] };
    await db.pengajuanHarga.deleteMany({ where: { produkId: semuaProduk } });
    await db.riwayatHarga.deleteMany({ where: { produkId: semuaProduk } });
    await db.batchStok.deleteMany({ where: { produkId: semuaProduk } });
    await db.produk.deleteMany({ where: { id: semuaProduk } });
    await db.logAktivitas.deleteMany({ where: { id: { gt: logAwal }, entitas: { in: ["pengajuan_harga", "tinjauan_transaksi"] } } });
    await db.$disconnect();
  });

  const ajukan = (pelaku: PelakuHarga, input: InputAjukanHarga) => db.$transaction((tx) => ajukanHargaTx(tx, pelaku, input));
  const setujui = (id: number) => db.$transaction((tx) => putuskanPengajuanTx(tx, owner, id, "setujui", {}));
  const tolak = (id: number, catatan?: string) => db.$transaction((tx) => putuskanPengajuanTx(tx, owner, id, "tolak", { catatan }));
  const hargaBatch = async (id: number) => (await db.batchStok.findUniqueOrThrow({ where: { id } })).hargaJual.toNumber();

  async function galatDari(janji: Promise<unknown>): Promise<GalatApi> {
    try {
      await janji;
    } catch (e) {
      if (e instanceof GalatApi) return e;
      throw e;
    }
    assert.fail("seharusnya ditolak");
  }

  it("admin mengajukan harga turun untuk batch lama sisa 4 → menunggu, harga batch belum berubah", async () => {
    const { hasil, event } = await ajukan(admin, { batchId: batch.lama, hargaBaru: 950_000, alasan: "Cuci gudang" });
    assert.equal(hasil.status, "menunggu");
    assert.equal(event[0]?.nama, "pengajuan:baru");
    assert.equal(event[0]?.ruang, "owner");
    assert.equal(await hargaBatch(batch.lama), HARGA_JUAL);
  });

  it("batch yang masih punya pengajuan menunggu → 409", async () => {
    const galat = await galatDari(ajukan(admin, { batchId: batch.lama, hargaBaru: 940_000, alasan: "Coba lagi" }));
    assert.equal(galat.status, 409);
  });

  it("batch sisa 0 → 422, harga sama → 422, batch cabang lain → 403", async () => {
    const habis = await galatDari(ajukan(admin, { batchId: batch.habis, hargaBaru: 950_000, alasan: "Batch habis" }));
    assert.equal(habis.status, 422);
    assert.ok(habis.detail?.batchId);
    const sama = await galatDari(ajukan(admin, { batchId: batch.baru, hargaBaru: HARGA_JUAL, alasan: "Harga sama" }));
    assert.equal(sama.status, 422);
    assert.ok(sama.detail?.hargaBaru);
    const lain = await galatDari(ajukan(admin, { batchId: batch.lain, hargaBaru: 950_000, alasan: "Cabang lain" }));
    assert.equal(lain.status, 403);
  });

  it("disetujui → hanya batch itu yang berubah; event sampai ke pengaju", async () => {
    const menunggu = await db.pengajuanHarga.findFirstOrThrow({ where: { batchId: batch.lama, status: "menunggu" } });
    const { hasil, event } = await setujui(menunggu.id);
    assert.equal(hasil.status, "disetujui");
    assert.equal(await hargaBatch(batch.lama), 950_000);
    assert.equal(await hargaBatch(batch.baru), HARGA_JUAL);
    assert.deepEqual(
      event.map((e) => e.nama),
      ["harga:berubah", "pengajuan:diputuskan"],
    );
    assert.deepEqual(event[0]?.ruang, [`cabang:${cabangAdmin}`, "owner"]);
    assert.deepEqual(event[1]?.ruang, [`pengguna:${admin.uid}`, `cabang:${cabangAdmin}`, "owner"]);
    const tersimpan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: menunggu.id } });
    assert.equal(tersimpan.penyetujuId, owner.uid);
    assert.ok(tersimpan.diputuskan);
    assert.equal((await db.produk.findUniqueOrThrow({ where: { id: produkId } })).hargaAcuan?.toNumber(), HARGA_JUAL);
  });

  it("Setujui di dua tab bersamaan → satu berhasil, satu 409", async () => {
    const { hasil } = await ajukan(admin, { batchId: batch.baru, hargaBaru: 1_100_000, alasan: "Harga distributor naik" });
    const hasilDua = await Promise.allSettled([setujui(hasil.id), setujui(hasil.id)]);
    const berhasil = hasilDua.filter((h) => h.status === "fulfilled");
    const gagal = hasilDua.flatMap((h) => (h.status === "rejected" ? [h.reason] : []));
    assert.equal(berhasil.length, 1);
    assert.equal(gagal.length, 1);
    assert.ok(gagal[0] instanceof GalatApi);
    assert.equal(gagal[0].status, 409);
    assert.equal(await hargaBatch(batch.baru), 1_100_000);
  });

  it("ditolak → harga lama tetap, catatan tersimpan", async () => {
    const { hasil } = await ajukan(admin, { batchId: batch.baru, hargaBaru: 700_000, alasan: "Terlalu murah" });
    const { hasil: keputusan, event } = await tolak(hasil.id, "Margin terlalu tipis");
    assert.equal(keputusan.status, "ditolak");
    assert.deepEqual(event.map((e) => e.nama), ["pengajuan:diputuskan"]);
    assert.deepEqual(event[0]?.ruang, [`pengguna:${admin.uid}`, `cabang:${cabangAdmin}`, "owner"]);
    assert.equal(await hargaBatch(batch.baru), 1_100_000);
    const tersimpan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: hasil.id } });
    assert.equal(tersimpan.catatanKeputusan, "Margin terlalu tipis");
  });

  it("restock disetujui → harga acuan produk dan riwayat_harga ikut berubah", async () => {
    const restock = await db.pengajuanHarga.create({
      data: {
        tipe: "restock",
        produkId,
        batchId: batch.lain,
        pengajuId: admin.uid,
        hargaLama: HARGA_JUAL,
        hargaBaru: 1_050_000,
        alasan: "Harga baru dari BM uji",
      },
    });
    const { event } = await setujui(restock.id);
    assert.equal(await hargaBatch(batch.lain), 1_050_000);
    assert.equal((await db.produk.findUniqueOrThrow({ where: { id: produkId } })).hargaAcuan?.toNumber(), 1_050_000);
    assert.equal(await db.riwayatHarga.count({ where: { produkId, harga: 1_050_000 } }), 1);
    assert.ok(event.some((e) => e.nama === "master:berubah"));
  });

  it("owner mengubah harga batch → langsung berlaku dan tercatat disetujui oleh dirinya", async () => {
    const { hasil, event } = await ajukan(owner, { batchId: batch.lain, hargaBaru: 990_000, alasan: "Penyesuaian owner" });
    assert.equal(hasil.status, "disetujui");
    assert.equal(await hargaBatch(batch.lain), 990_000);
    assert.deepEqual(event.map((e) => e.nama), ["harga:berubah"]);
    assert.deepEqual(event[0]?.ruang, [`cabang:${cabangLain}`, "owner"]);
    const tersimpan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: hasil.id } });
    assert.equal(tersimpan.penyetujuId, owner.uid);
  });

  it("pengajuan yang tidak ada → 404", async () => {
    const galat = await galatDari(setujui(999_999_999));
    assert.equal(galat.status, 404);
  });

  it("catatUntukDitinjau: diskon Rp50.000 tercatat sekali, duplikat diabaikan, transaksi tidak berubah", async () => {
    const transaksi = await db.transaksi.create({
      data: {
        nomor: `${kode}-TRX`,
        cabangId: cabangAdmin,
        penggunaId: admin.uid,
        channel: "toko",
        metodeBayar: "tunai",
        total: 1_150_000,
        idempotencyKey: randomUUID(),
      },
    });
    transaksiUji.push(transaksi.id);
    const input = {
      jenis: "diskon" as const,
      transaksiId: transaksi.id,
      nilai: DISKON,
      ringkasan: `${transaksi.nomor} · diskon Rp50.000 (4,2%) · ${admin.username}`,
    };

    const pertama = await db.$transaction((tx) => catatUntukDitinjau(tx, input));
    assert.equal(pertama[0]?.nama, "tinjauan:baru");
    assert.equal(pertama[0]?.ruang, "owner");
    const kedua = await db.$transaction((tx) => catatUntukDitinjau(tx, input));
    assert.deepEqual(kedua, []);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: transaksi.id } }), 1);

    const tinjauan = await db.tinjauanTransaksi.findFirstOrThrow({ where: { transaksiId: transaksi.id } });
    assert.equal(tinjauan.nilai?.toNumber(), DISKON);
    await db.$transaction((tx) => tandaiTinjauanTx(tx, owner, tinjauan.id, { status: "ditinjau", catatan: "Wajar" }));
    const sesudah = await db.tinjauanTransaksi.findUniqueOrThrow({ where: { id: tinjauan.id } });
    assert.equal(sesudah.status, "ditinjau");
    assert.equal(sesudah.peninjauId, owner.uid);

    const transaksiSesudah = await db.transaksi.findUniqueOrThrow({ where: { id: transaksi.id } });
    assert.equal(transaksiSesudah.total.toNumber(), 1_150_000);
    assert.equal(transaksiSesudah.status, "selesai");
  });

  it("ringkasan lebih dari 200 karakter ditolak", async () => {
    const galat = await galatDari(
      db.$transaction((tx) => catatUntukDitinjau(tx, { jenis: "void", ringkasan: "x".repeat(201) })),
    );
    assert.equal(galat.status, 422);
  });

  async function buatRestockTanpaAcuan(): Promise<number> {
    // Barang masuk pertama untuk produk tanpa harga acuan mengajukan restock dengan hargaLama = hargaBaru.
    const p = await db.pengajuanHarga.create({
      data: {
        tipe: "restock",
        produkId: produkTanpaAcuan,
        batchId: batchTanpaAcuan,
        pengajuId: admin.uid,
        hargaLama: HARGA_JUAL,
        hargaBaru: HARGA_JUAL,
        alasan: "Harga pertama dari barang masuk",
      },
    });
    return p.id;
  }

  const acuan = async (id: number) => (await db.produk.findUniqueOrThrow({ where: { id } })).hargaAcuan;

  it("P04-2-11: restock ditolak untuk produk tanpa harga acuan → acuan tetap kosong, tanpa riwayat baru", async () => {
    const id = await buatRestockTanpaAcuan();
    await tolak(id, "Belum");
    assert.equal(await acuan(produkTanpaAcuan), null);
    assert.equal(await db.riwayatHarga.count({ where: { produkId: produkTanpaAcuan } }), 0);
  });

  it("P04-2-09: restock disetujui untuk produk tanpa harga acuan (hargaLama = hargaBaru) → acuan terisi, riwayat +1", async () => {
    const id = await buatRestockTanpaAcuan();
    await setujui(id);
    assert.equal((await acuan(produkTanpaAcuan))?.toNumber(), HARGA_JUAL);
    assert.equal(await db.riwayatHarga.count({ where: { produkId: produkTanpaAcuan } }), 1);
  });

  it("P04-2-13: keputusan mengisi penyetuju, waktu, catatan, dan menambah tepat satu log_aktivitas", async () => {
    const { hasil } = await ajukan(admin, { batchId: batch.baru, hargaBaru: 1_200_000, alasan: "Cek jejak keputusan" });
    const sebelum = await db.logAktivitas.count({ where: { entitas: "pengajuan_harga" } });
    await db.$transaction((tx) => putuskanPengajuanTx(tx, owner, hasil.id, "tolak", { catatan: "Jejak uji" }));
    const tersimpan = await db.pengajuanHarga.findUniqueOrThrow({ where: { id: hasil.id } });
    assert.equal(tersimpan.penyetujuId, owner.uid);
    assert.ok(tersimpan.diputuskan);
    assert.equal(tersimpan.catatanKeputusan, "Jejak uji");
    assert.equal(await db.logAktivitas.count({ where: { entitas: "pengajuan_harga" } }), sebelum + 1);
    const log = await db.logAktivitas.findFirstOrThrow({ where: { entitas: "pengajuan_harga" }, orderBy: { id: "desc" } });
    assert.equal(log.aksi, "harga_ditolak");
    assert.equal(log.penggunaId, owner.uid);
  });

  it("P04-2-16 dan P04-2-17: jenis berbeda untuk transaksi sama → dua baris; ditinjau lalu ditandai tanpa mengubah transaksi", async () => {
    const transaksi = await db.transaksi.create({
      data: {
        nomor: `${kode}-TRX2`,
        cabangId: cabangAdmin,
        penggunaId: admin.uid,
        channel: "toko",
        metodeBayar: "tunai",
        total: 500_000,
        idempotencyKey: randomUUID(),
      },
    });
    transaksiUji.push(transaksi.id);
    await db.$transaction((tx) => catatUntukDitinjau(tx, { jenis: "diskon", transaksiId: transaksi.id, nilai: DISKON, ringkasan: "Diskon uji" }));
    await db.$transaction((tx) => catatUntukDitinjau(tx, { jenis: "void", transaksiId: transaksi.id, nilai: 500_000, ringkasan: "Void uji" }));
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: transaksi.id } }), 2);

    const diskon = await db.tinjauanTransaksi.findFirstOrThrow({ where: { transaksiId: transaksi.id, jenis: "diskon" } });
    const stokSebelum = await db.stokCabang.aggregate({ _sum: { jumlah: true }, where: { cabangId: cabangAdmin } });
    await db.$transaction((tx) => tandaiTinjauanTx(tx, owner, diskon.id, { status: "ditinjau" }));
    await db.$transaction((tx) => tandaiTinjauanTx(tx, owner, diskon.id, { status: "ditandai", catatan: "Bahas minggu depan" }));
    const sesudah = await db.tinjauanTransaksi.findUniqueOrThrow({ where: { id: diskon.id } });
    assert.equal(sesudah.status, "ditandai");
    assert.equal(sesudah.catatan, "Bahas minggu depan");

    const transaksiSesudah = await db.transaksi.findUniqueOrThrow({ where: { id: transaksi.id } });
    assert.equal(transaksiSesudah.total.toNumber(), 500_000);
    assert.equal(transaksiSesudah.status, "selesai");
    const stokSesudah = await db.stokCabang.aggregate({ _sum: { jumlah: true }, where: { cabangId: cabangAdmin } });
    assert.equal(stokSesudah._sum.jumlah, stokSebelum._sum.jumlah);
  });
});
