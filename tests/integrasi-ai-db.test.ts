import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { modelTiruan, prediksiTiruan } from "../scripts/prediksi-tiruan";
import { mingguWib, type Permintaan } from "../src/features/forecasting/permintaan-ai";
import { rekomendasiTerbaru, ubahStatusTerbaru } from "../src/features/forecasting/rekomendasi-terbaru";
import { perbaruiPrediksi } from "../src/features/forecasting/perbarui";
import { GalatPrediksi } from "../src/features/forecasting/jawaban-ai";

const url = process.env.DATABASE_URL_UJI ?? "";

describe("pembaruan prediksi di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  const versi = `uji-${randomUUID()}`;
  const versiLain = `uji-${randomUUID()}`;
  const model = { ...modelTiruan, versi_model: versi };
  const nomor = `AI-${Date.now()}`;
  let db: PrismaClient;
  const { mulai, lampau } = mingguWib(new Date());

  before(async () => {
    // Batasi pembacaan ke produk seed agar hasil tes tidak mengikat produk sementara milik tes paralel.
    const klien = new PrismaClient({ adapter: new PrismaMariaDb(url) });
    db = klien.$extends({
      query: { produk: { findMany({ args, query }) {
        args.where = { ...args.where, kode: "BAN-001" };
        return query(args);
      } } },
    }) as PrismaClient;
    const produk = await db.produk.findUniqueOrThrow({ where: { kode: "BAN-001" } });
    const cabang = await db.cabang.findUniqueOrThrow({ where: { kode: "BTU" } });
    const pengguna = await db.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
    const batas = new Date(`${mulai}T00:00:00+07:00`);
    for (const [i, status, waktuTransaksi] of [
      [1, "selesai", new Date(+batas - 1)], [2, "void", new Date(+batas - 2)], [3, "selesai", batas],
    ] as const) {
      await db.transaksi.create({ data: {
        nomor: `${nomor}-${i}`, idempotencyKey: randomUUID(), cabangId: cabang.id, penggunaId: pengguna.id,
        channel: "toko", metodeBayar: "tunai", status, waktuTransaksi, total: 5000,
        detail: { create: [2, 3].map((jumlah) => ({
          produkId: produk.id, jumlah, hargaSatuan: 1000, hargaAsli: 1000, subtotal: jumlah * 1000,
        })) },
      } });
    }
  });

  after(async () => {
    if (!db) return;
    try {
      await db.$transaction(async (tx) => {
        const modelUji = { versi: { in: [versi, versiLain] } };
        await tx.prediksiMingguan.deleteMany({ where: { model: modelUji } });
        await tx.rekomendasiRestock.deleteMany({ where: { model: modelUji } });
        await tx.modelForecast.deleteMany({ where: modelUji });
        const where = { nomor: { startsWith: nomor } };
        await tx.detailTransaksi.deleteMany({ where: { transaksi: where } });
        await tx.transaksi.deleteMany({ where });
      });
    } finally {
      await db.$disconnect();
    }
  });

  const layanan = async (badan: Permintaan) => ({
    model, jawaban: { ...prediksiTiruan(badan), versi_model: versi },
  });

  it("menyimpan 52 aktual, 12 prediksi dan satu rekomendasi per cabang tanpa menulis ulang versi", async () => {
    const lama = await db.rekomendasiRestock.findMany({ where: { model: { versi: "contoh-seed" } } });
    await perbaruiPrediksi(db, url, async (badan) => {
      assert.equal(badan.stok.length, 2);
      const batu = badan.stok.find((s) => s.cabang_kode === "BTU")!;
      assert.equal(batu.produk_kode, "BAN-001");
      assert.ok(batu.lead_time_hari !== null);
      return layanan(badan);
    });
    const data = await db.modelForecast.findUniqueOrThrow({
      where: { versi }, include: { prediksi: { include: { cabang: true } }, rekomendasi: true },
    });
    assert.equal(data.catatan, model.catatan);
    assert.equal(data.contoh, false);
    assert.equal(data.prediksi.length, 2 * 64);
    const batu = data.prediksi.filter((p) => p.cabang.kode === "BTU");
    assert.equal(batu.filter((p) => p.aktual === null && p.prediksi !== null).length, 12);
    assert.equal(batu.find((p) => +p.minggu === +new Date(lampau[51]))?.aktual, 5);
    assert.equal(batu.find((p) => +p.minggu === +new Date(lampau[50]))?.aktual, 0);
    assert.equal(data.rekomendasi.length, 2);
    assert.ok(data.rekomendasi.every((r) => r.status === "baru" && r.penjelasanAi?.includes("Stok")));
    // Tiruan tidak mengirim penjelasan_sumber, jadi sumbernya tidak diketahui dan label AI tidak tampil.
    assert.ok(data.rekomendasi.every((r) => r.penjelasanSumber === null));
    assert.deepEqual(await db.rekomendasiRestock.findMany({ where: { model: { versi: "contoh-seed" } } }), lama);
  });

  it("versi yang sama mempertahankan pesanan owner dan hanya menampilkan set terbaru", async () => {
    await perbaruiPrediksi(db, url, layanan);
    const { id } = await db.modelForecast.findUniqueOrThrow({ where: { versi } });
    const awal = await rekomendasiTerbaru(db, id, null);
    assert.equal(awal.length, 2);
    const pesanan = await db.rekomendasiRestock.update({
      where: { id: awal[0].id }, data: { status: "dipesan", diperbarui: new Date() },
    });
    await perbaruiPrediksi(db, url, async (badan) => ({
      ...await layanan(badan), model: { ...model, catatan: "Berubah" },
    }));
    assert.deepEqual(await db.rekomendasiRestock.findUnique({ where: { id: pesanan.id } }), pesanan);
    assert.equal((await db.modelForecast.findUniqueOrThrow({ where: { id } })).catatan, model.catatan);
    const tampil = await rekomendasiTerbaru(db, id, null);
    assert.equal(tampil.length, 2);
    assert.ok(tampil.every((r) => r.status === "baru" && r.dibuat > pesanan.dibuat));
    assert.equal(new Set(tampil.map((r) => +r.dibuat)).size, 1);
    const cabang = await rekomendasiTerbaru(db, id, pesanan.cabangId);
    assert.equal(cabang.length, 1);
    assert.equal(cabang[0].id, tampil.find((r) => r.cabangId === pesanan.cabangId)?.id);
  });

  it("menolak status dari halaman lama setelah pembaruan versi sama atau pergantian model", async () => {
    await perbaruiPrediksi(db, url, layanan);
    const { id } = await db.modelForecast.findUniqueOrThrow({ where: { versi } });
    const [lama] = await rekomendasiTerbaru(db, id, null);
    await perbaruiPrediksi(db, url, layanan);
    assert.equal(await ubahStatusTerbaru(db, lama.id, "dipesan"), null);
    const baca = (id: number) => db.rekomendasiRestock.findUniqueOrThrow({ where: { id } });
    assert.equal((await baca(lama.id)).status, "baru");
    assert.equal((await baca(lama.id)).diperbarui, null);

    const [aktif] = await rekomendasiTerbaru(db, id, null);
    assert.deepEqual(await ubahStatusTerbaru(db, aktif.id, "dipesan"), { status: "baru" });
    const pesanan = await baca(aktif.id);
    assert.equal(pesanan.status, "dipesan");
    await perbaruiPrediksi(db, url, async (badan) => ({
      model: { ...model, versi_model: versiLain },
      jawaban: { ...prediksiTiruan(badan), versi_model: versiLain },
    }));
    assert.equal(await ubahStatusTerbaru(db, aktif.id, "diabaikan"), null);
    assert.deepEqual(await baca(aktif.id), pesanan);
  });

  const isi = async () => JSON.stringify(await Promise.all([
    db.modelForecast.findMany({ orderBy: { id: "asc" } }),
    db.prediksiMingguan.findMany({ orderBy: { id: "asc" } }),
    db.rekomendasiRestock.findMany({ orderBy: { id: "asc" } }),
  ]));

  it("jawaban rusak dan galat layanan tidak mengubah ketiga tabel", async () => {
    const awal = await isi();
    await assert.rejects(perbaruiPrediksi(db, url, async () => ({ model, jawaban: {} })), GalatPrediksi);
    await assert.rejects(perbaruiPrediksi(db, url, async () => { throw new Error("Mati"); }), /Mati/);
    assert.equal(await isi(), awal);
  });

  it("kegagalan saat menulis rekomendasi membatalkan seluruh transaksi", async () => {
    const awal = await isi();
    const gagal = db.$extends({
      query: { rekomendasiRestock: { async createMany() { throw new Error("Gagal menulis rekomendasi"); } } },
    }) as PrismaClient;
    await assert.rejects(perbaruiPrediksi(gagal, url, layanan), /Gagal menulis rekomendasi/);
    assert.equal(await isi(), awal);
  });

  it("dua pembaruan bersamaan hanya memanggil layanan sekali", async () => {
    let panggilan = 0;
    const hasil = await perbaruiPrediksi(db, url, async (badan) => {
      panggilan++;
      await assert.rejects(perbaruiPrediksi(db, url, async (lain) => {
        panggilan++;
        return layanan(lain);
      }), (e) => e instanceof GalatPrediksi && e.status === 409);
      return layanan(badan);
    });
    assert.equal(hasil.versi, versi);
    assert.equal(panggilan, 1);
  });
});
