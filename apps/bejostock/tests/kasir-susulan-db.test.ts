import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import type { InputTransaksi } from "../src/features/kasir/tipe";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { hasilSebelumnya } from "../src/features/kasir/server/hasil-sebelumnya";
import { daftarTransaksi, detailTransaksi } from "../src/features/kasir/server/query-transaksi";
import { voidTransaksiTx } from "../src/features/kasir/server/void-tx";
import { eksporPenjualan } from "../src/features/kasir/server/query-ekspor";
import { GalatStok } from "../src/features/stok/fifo";
import { keGalatApi } from "../src/lib/api";
import { tanggalWIB } from "../src/lib/waktu";

const url = process.env.DATABASE_URL_UJI;
describe("nota susulan atomik di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient, sesi: Sesi;
  let cabang: number, barang: number, jasa: number, kodeCabang: string;
  const waktuNota = new Date(`${tanggalWIB(Date.now() - 7 * 86400000)}T00:30:00+07:00`);
  const tanggalNota = tanggalWIB(waktuNota);
  const kategori: number[] = [], produk: number[] = [];
  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
    const kode = randomUUID().slice(0, 8);
    const hash = (await db.pengguna.findFirstOrThrow()).passwordHash;
    kodeCabang = kode.slice(0, 5);
    cabang = (await db.cabang.create({ data: { kode: kodeCabang, nama: `Susulan ${kode}`, alamat: "Fixture otomatis" } })).id;
    const a = await db.pengguna.create({ data: { username: `uji.susulan.${kode}`, passwordHash: hash, peran: "admin", cabangId: cabang } });
    sesi = { uid: a.id, username: a.username, peran: "admin", cabangId: cabang };
    for (const tipe of ["barang", "jasa"] as const) {
      const k = await db.kategori.create({ data: { nama: `Susulan ${tipe} ${kode}`, tipe, pakaiStok: tipe === "barang" } });
      kategori.push(k.id);
      const p = await db.produk.create({ data: { kode: `SUS-${tipe}-${kode}`, nama: `Uji ${tipe}`, kategoriId: k.id, hargaAcuan: tipe === "barang" ? 120000 : 50000 } });
      produk.push(p.id);
    }
    [barang, jasa] = produk;
    await db.stokCabang.create({ data: { produkId: barang, cabangId: cabang, jumlah: 4 } });
    await db.batchStok.createMany({ data: [
      { produkId: barang, cabangId: cabang, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date(+waktuNota - 86400000) },
      { produkId: barang, cabangId: cabang, hargaBeli: 60000, hargaJual: 120000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date(+waktuNota + 86400000) },
    ] });
  });
  after(async () => {
    if (!db) return;
    if (sesi) {
      await db.tinjauanTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.detailTransaksi.deleteMany({ where: { transaksi: { penggunaId: sesi.uid } } });
      await db.logAktivitas.deleteMany({ where: { penggunaId: sesi.uid } });
      await db.transaksi.deleteMany({ where: { penggunaId: sesi.uid } });
    }
    await db.bukuStok.deleteMany({ where: { produkId: { in: produk } } });
    await db.batchStok.deleteMany({ where: { produkId: { in: produk } } });
    await db.stokCabang.deleteMany({ where: { produkId: { in: produk } } });
    await db.produk.deleteMany({ where: { id: { in: produk } } });
    await db.kategori.deleteMany({ where: { id: { in: kategori } } });
    if (cabang) await db.nomorUrut.deleteMany({ where: { cabangId: cabang } });
    if (sesi) await db.pengguna.delete({ where: { id: sesi.uid } });
    if (cabang) await db.cabang.delete({ where: { id: cabang } });
    await db.$disconnect();
  });
  const input = (): InputTransaksi => ({ metodeBayar: "tunai", perkiraanTotal: "150000", idempotencyKey: randomUUID(),
    baris: [{ produkId: barang, jumlah: 1 }, { produkId: jasa, jumlah: 1 }],
    susulan: { nomorManual: "MAN-001", waktuTransaksi: waktuNota.toISOString(), alasan: "Koneksi terputus" },
  });

  it("menolak nota terlalu lama sebelum mencatat nota, mutasi, tinjauan, atau mengurangi stok", async () => {
    const sebelum = await db.batchStok.findMany({ where: { produkId: barang }, orderBy: { id: "asc" }, select: { id: true, sisa: true } });
    const kiriman = input();
    await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, {
      ...kiriman, susulan: { ...kiriman.susulan!, waktuTransaksi: "2001-01-01T00:00:00Z" },
    })), (e) => {
      const galat = keGalatApi(e);
      return galat.status === 422 && galat.detail?.waktuTransaksi?.includes("30") === true;
    });
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 4);
    assert.deepEqual(await db.batchStok.findMany({ where: { produkId: barang }, orderBy: { id: "asc" }, select: { id: true, sisa: true } }), sebelum);
    assert.equal(await db.transaksi.count({ where: { penggunaId: sesi.uid } }), 0);
    assert.equal(await db.bukuStok.count({ where: { produkId: barang } }), 0);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksi: { penggunaId: sesi.uid } } }), 0);
  });

  it("tidak mengambil batch yang belum masuk pada waktu penjualan asli", async () => {
    await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, { ...input(), baris: [{ produkId: barang, jumlah: 3 }], perkiraanTotal: "320000" }), { timeout: 15000 }), (e) => e instanceof GalatStok && e.message.includes("waktu nota"));
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 4);
    assert.equal(await db.transaksi.count({ where: { penggunaId: sesi.uid } }), 0);
  });

  it("dua UUID dengan nomor manual sama hanya membuat satu nota dan satu pengurangan stok", async () => {
    const kiriman = [input(), input()];
    const hasil = await Promise.allSettled(kiriman.map((i) => db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, i), { timeout: 15000 })));
    assert.equal(hasil.filter((r) => r.status === "fulfilled").length, 1);
    const gagal = hasil.find((r) => r.status === "rejected");
    assert.ok(gagal?.status === "rejected" && gagal.reason.code === "P2002");
    const index = hasil.findIndex((r) => r.status === "fulfilled");
    const sukses = hasil[index];
    assert.ok(sukses.status === "fulfilled");
    const { hasil: notaBaru, event } = sukses.value;
    assert.equal(notaBaru.nomor, `TRX-${kodeCabang}-${tanggalNota.slice(2).replaceAll("-", "")}-0001`);
    assert.ok(event.some((e) => e.nama === "tinjauan:baru"));
    const nota = await detailTransaksi(db, sesi, notaBaru.id);
    assert.equal(nota?.nomorManual, "MAN-001");
    assert.equal((await daftarTransaksi(db, sesi, { halaman: 1, q: "MAN-001" })).meta.total, 1);
    assert.equal(nota.alasanSusulan, "Koneksi terputus");
    assert.equal(nota.waktuTransaksi, waktuNota.toISOString());
    assert.ok(nota.dicatatPada && +new Date(nota.dicatatPada) > +new Date(nota.waktuTransaksi));
    const mutasi = await db.bukuStok.findFirstOrThrow({ where: { refId: notaBaru.nomor, tipe: "jual" } });
    assert.ok(Math.abs(+mutasi.waktu - +new Date(nota.dicatatPada)) < 60_000);
    assert.equal(nota.detail.find((d) => d.batchId)?.hargaSatuan, "100000");
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 3);
    assert.equal(await db.stokCabang.count({ where: { produkId: jasa } }), 0);
    assert.deepEqual(await hasilSebelumnya(db, sesi, cabang, kiriman[index]), notaBaru);
    assert.equal(await db.tinjauanTransaksi.count({ where: { transaksiId: notaBaru.id, jenis: "susulan" } }), 1);
    const csv = await eksporPenjualan(db, sesi, { dari: tanggalNota, sampai: tanggalNota, status: "selesai" });
    const barisNota = csv.trimEnd().split("\r\n").slice(1)
      .map((baris) => baris.split(",", 4))
      .filter((kolom) => kolom[1] === nota.nomor);
    assert.equal(barisNota.length, nota.detail.length);
    assert.ok(barisNota.every((kolom) => kolom[3] === `${tanggalNota}T00:30:00+07:00`));
    await db.$transaction((tx) => voidTransaksiTx(tx, sesi, notaBaru.id, { alasan: "Uji pembatalan susulan" }));
    assert.equal((await db.stokCabang.findFirstOrThrow({ where: { produkId: barang } })).jumlah, 4);
    // Referensi nota asli tetap unik meskipun nota sistem sudah dibatalkan.
    await assert.rejects(db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, input())), (e: unknown) => typeof e === "object" && e !== null && "code" in e && e.code === "P2002");
  });

  it("melanjutkan nomor pada tanggal nota WIB dan memakai nomor hari ini untuk transaksi biasa", async () => {
    const tanggalInput = tanggalWIB(Date.now());
    const tanggalSusulan = tanggalWIB(+waktuNota - 86400000);
    const kiriman = { ...input(), perkiraanTotal: "50000", baris: [{ produkId: jasa, jumlah: 1 }] };
    const prefixSusulan = `TRX-${kodeCabang}-${tanggalSusulan.slice(2).replaceAll("-", "")}`;
    const susulan = { ...kiriman.susulan!, waktuTransaksi: `${tanggalSusulan}T00:30:00+07:00`, nomorManual: "MAN-002" };
    const pertama = await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, { ...kiriman, susulan }));
    assert.equal(pertama.hasil.nomor, `${prefixSusulan}-0001`);
    const kedua = await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, {
      ...kiriman, idempotencyKey: randomUUID(), susulan: { ...susulan, nomorManual: "MAN-003" },
    }));
    assert.equal(kedua.hasil.nomor, `${prefixSusulan}-0002`);
    const biasa = await db.$transaction((tx) => simpanTransaksiTx(tx, sesi, cabang, {
      ...kiriman, idempotencyKey: randomUUID(), susulan: undefined,
    }));
    const notaBiasa = await db.transaksi.findUniqueOrThrow({ where: { id: biasa.hasil.id } });
    const nomorHarian = [tanggalInput, tanggalWIB(Date.now())].map((tanggal) => `TRX-${kodeCabang}-${tanggal.slice(2).replaceAll("-", "")}-0001`);
    assert.ok(nomorHarian.includes(notaBiasa.nomor));
    assert.equal(notaBiasa.dicatatPada, null);
  });
});
