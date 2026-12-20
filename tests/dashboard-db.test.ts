import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import { ambilDashboard } from "../src/features/dashboard/server/query";
import { ambilLaporan } from "../src/features/laporan/server/query";
import { GalatApi } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
describe("dashboard owner di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("mencocokkan 30 nota dengan hitungan manual dan laporan pada batas bulan WIB", async () => {
    const batal = new Error("rollback fixture dashboard");
    await assert.rejects(db.$transaction(async (tx) => {
      const kode = randomUUID().slice(0, 6);
      const owner = await tx.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
      const sesi: Sesi = { uid: owner.id, username: owner.username, peran: "owner", cabangId: null };
      const a = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}A`, nama: "Dashboard A", alamat: "Fixture" } });
      const b = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}B`, nama: "Dashboard B", alamat: "Fixture" } });
      const kosong = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}C`, nama: "Dashboard kosong", alamat: "Fixture" } });
      const kategori = await tx.kategori.create({ data: { nama: `Dashboard ${kode}`, tipe: "barang", pakaiStok: true } });
      const produk = await tx.produk.create({ data: { kode: `DB-${kode}`, nama: "Barang dashboard", kategoriId: kategori.id } });

      const hariIni = new Date("2007-11-30T17:00:00Z");
      const kemarin = new Date("2007-11-30T16:59:59.999Z");
      const besok = new Date("2007-12-01T17:00:00Z");
      const skenario = [
        { cabangId: a.id, banyak: 8, total: 125_000, waktuTransaksi: hariIni, status: "selesai" },
        { cabangId: a.id, banyak: 5, total: 40_000, waktuTransaksi: kemarin, status: "selesai", dicatatPada: hariIni },
        { cabangId: a.id, banyak: 2, total: 900_000, waktuTransaksi: hariIni, status: "void" },
        { cabangId: b.id, banyak: 9, total: 85_000, waktuTransaksi: hariIni, status: "selesai" },
        { cabangId: b.id, banyak: 4, total: 70_000, waktuTransaksi: kemarin, status: "selesai" },
        { cabangId: b.id, banyak: 2, total: 800_000, waktuTransaksi: hariIni, status: "void" },
      ] as const;
      const dibuat = await tx.transaksi.createMany({ data: skenario.flatMap(({ banyak, ...data }, grup) =>
        Array.from({ length: banyak }, (_, i) => ({
          ...data, nomor: `DB-${kode}-${grup}-${i}`, penggunaId: owner.id, idempotencyKey: randomUUID(), channel: "toko" as const, metodeBayar: "tunai" as const,
        }))),
      });
      assert.equal(dibuat.count, 30);

      const barisMutasi = (cabangId: number, waktu: Date, perubahan: number, tipe: "masuk" | "jual" | "void") => ({
        cabangId, waktu, perubahan, tipe, produkId: produk.id, saldoAkhir: 0,
      });
      await tx.bukuStok.createMany({ data: [
        barisMutasi(a.id, kemarin, 90, "masuk"), barisMutasi(a.id, hariIni, 25, "masuk"),
        barisMutasi(a.id, hariIni, -8, "jual"), barisMutasi(a.id, hariIni, 2, "void"),
        barisMutasi(b.id, hariIni, 31, "masuk"), barisMutasi(b.id, hariIni, -9, "jual"),
        barisMutasi(a.id, besok, 12, "masuk"),
      ] });

      const dashboard = await ambilDashboard(tx, sesi, hariIni);
      assert.equal(dashboard.hariIni, "2007-12-01");
      assert.equal(dashboard.awalBulan, "2007-12-01");
      const harapan = [
        { id: a.id, nama: a.nama, penjualanHari: "1000000", penjualanBulan: "1000000", masuk: "27", keluar: "8" },
        { id: b.id, nama: b.nama, penjualanHari: "765000", penjualanBulan: "765000", masuk: "31", keluar: "9" },
        { id: kosong.id, nama: kosong.nama, penjualanHari: "0", penjualanBulan: "0", masuk: "0", keluar: "0" },
      ];
      for (const cabang of harapan) {
        assert.deepEqual(dashboard.cabang.find((c) => c.id === cabang.id), cabang);
        const laporan = await ambilLaporan(tx, sesi, { dari: dashboard.awalBulan, sampai: dashboard.hariIni, cabangId: cabang.id, kelompok: "bulanan", halamanStok: 1 });
        assert.equal(laporan.penjualan.ringkasan.penjualan, cabang.penjualanBulan);
        assert.equal(laporan.stok.ringkasan.masuk, cabang.masuk);
        assert.equal(laporan.stok.ringkasan.keluar, cabang.keluar);
      }
      assert.equal(dashboard.tren.length, 7);
      assert.deepEqual(dashboard.tren.slice(-3), [
        { tanggal: "2007-11-29", penjualan: "0" },
        { tanggal: "2007-11-30", penjualan: "480000" },
        { tanggal: "2007-12-01", penjualan: "1765000" },
      ]);
      const dashboardBesok = await ambilDashboard(tx, sesi, besok);
      assert.deepEqual(dashboardBesok.cabang.find((c) => c.id === a.id), { ...harapan[0], penjualanHari: "0", masuk: "39" });

      await assert.rejects(ambilDashboard(tx, { ...sesi, peran: "admin", cabangId: a.id }, hariIni),
        (e) => e instanceof GalatApi && e.status === 403);
      throw batal;
    }, { timeout: 20000 }), (e) => e === batal);
  });

  it("memakai rekomendasi aktif dari pembaruan terakhir dan menandai data contoh", async () => {
    const batal = new Error("rollback fixture restock");
    await assert.rejects(db.$transaction(async (tx) => {
      const owner = await tx.pengguna.findFirstOrThrow({ where: { peran: "owner" } });
      const cabang = await tx.cabang.findFirstOrThrow();
      const produk = await tx.produk.findFirstOrThrow();
      const sesi: Sesi = { uid: owner.id, username: owner.username, peran: "owner", cabangId: null };
      const model = await tx.modelForecast.create({ data: { versi: `dashboard-${randomUUID().slice(0, 8)}`, dilatihPada: new Date(), contoh: true } });
      const dasar = { modelId: model.id, cabangId: cabang.id, produkId: produk.id, prediksiKebutuhan: 9 };
      const terbaru = new Date("2026-12-10T00:00:00Z");
      await tx.rekomendasiRestock.createMany({ data: [
        { ...dasar, dibuat: new Date("2026-12-09T00:00:00Z"), status: "baru", saranTanggal: new Date("2026-12-11Z"), saranJumlah: 20 },
        { ...dasar, dibuat: terbaru, status: "dipesan", saranTanggal: new Date("2026-12-12Z"), saranJumlah: 10 },
        { ...dasar, dibuat: terbaru, status: "diketahui", saranTanggal: new Date("2026-12-16Z"), saranJumlah: 8 },
        { ...dasar, dibuat: terbaru, status: "baru", saranTanggal: new Date("2026-12-14Z"), saranJumlah: 6 },
        { ...dasar, dibuat: terbaru, status: "baru", saranTanggal: new Date("2026-12-18Z"), saranJumlah: 11 },
        { ...dasar, dibuat: terbaru, status: "baru", saranTanggal: new Date("2026-12-20Z"), saranJumlah: 15 },
        { ...dasar, dibuat: terbaru, status: "baru", saranTanggal: new Date("2026-12-13Z"), saranJumlah: 0 },
      ] });
      const dashboard = await ambilDashboard(tx, sesi);
      assert.equal(dashboard.restock?.contoh, true);
      assert.equal(dashboard.restock?.dibuat.toISOString(), terbaru.toISOString());
      assert.deepEqual(dashboard.restock?.saran.map((s) => s.saranJumlah), [6, 8, 11]);
      assert.equal(dashboard.restock?.jumlahLainnya, 1);
      throw batal;
    }), (e) => e === batal);
  });
});
