import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { skemaCariKasir } from "../src/features/kasir/skema";
import { cariProdukKasir } from "../src/features/kasir/server/query";

it("membatasi pembaruan stok keranjang ke maksimal 20 ID produk yang berbeda", () => {
  const hasil = skemaCariKasir.validate({ produkId: ["12", "15"] });
  assert.ifError(hasil.error);
  assert.deepEqual(hasil.value.produkId, [12, 15]);
  assert.ok(skemaCariKasir.validate({ produkId: [12, 12] }).error);
  assert.ok(skemaCariKasir.validate({ produkId: Array.from({ length: 21 }, (_, i) => i + 1) }).error);
  assert.ok(skemaCariKasir.validate({ produkId: [0] }).error);
  assert.ok(skemaCariKasir.validate({ produkId: [12], q: "ban" }).error);
  const denganJumlah = skemaCariKasir.validate({ produkId: ["12", "15"], jumlah: ["3", "1"] });
  assert.ifError(denganJumlah.error);
  assert.deepEqual(denganJumlah.value.jumlah, [3, 1]);
  assert.equal(skemaCariKasir.validate({ jumlah: [3] }).error?.message, "Jumlah hanya dapat dikirim bersama daftar produk keranjang.");
  assert.equal(skemaCariKasir.validate({ produkId: [12], q: "ban" }).error?.message, "Gunakan pencarian kata atau daftar produk keranjang, tidak keduanya.");
  assert.ok(skemaCariKasir.validate({ produkId: [12, 15], jumlah: [3] }).error);
  assert.ok(skemaCariKasir.validate({ produkId: [12], jumlah: [0] }).error);
});

const url = process.env.DATABASE_URL_UJI;
describe("stok cabang lain di kasir", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("menemukan barang habis lewat pencarian dan memperbarui stok keranjang lintas cabang", async () => {
    const batal = new Error("rollback fixture stok kasir");
    await assert.rejects(db.$transaction(async (tx) => {
      const kode = randomUUID().slice(0, 8);
      const a = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}A`, nama: "Kasir A", alamat: "Fixture" } });
      const b = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}B`, nama: "Kasir B", alamat: "Fixture" } });
      const c = await tx.cabang.create({ data: { kode: `${kode.slice(0, 4)}C`, nama: "Kasir kosong", alamat: "Fixture" } });
      const kategori = await tx.kategori.create({ data: { nama: `Stok kasir ${kode}`, tipe: "barang", pakaiStok: true } });
      const kategoriJasa = await tx.kategori.create({ data: { nama: `Jasa kasir ${kode}`, tipe: "jasa", pakaiStok: false } });
      const buatProduk = (akhiran: string, kategoriId = kategori.id) => tx.produk.create({
        data: { kode: `KS-${kode}-${akhiran}`, nama: `${akhiran} ${kode}`, kategoriId, hargaAcuan: 15000 },
      });
      const ban = await buatProduk("tersisa");
      const habis = await buatProduk("habis-lokal");
      const kosong = await buatProduk("habis-semua");
      const jasa = await buatProduk("jasa", kategoriJasa.id);
      await tx.stokCabang.createMany({ data: [
        { produkId: ban.id, cabangId: a.id, jumlah: 2 },
        { produkId: ban.id, cabangId: b.id, jumlah: 7 },
        { produkId: ban.id, cabangId: c.id, jumlah: 0 },
        { produkId: habis.id, cabangId: b.id, jumlah: 3 },
      ] });
      const batch = await tx.batchStok.create({ data: {
        produkId: ban.id, cabangId: a.id, hargaBeli: 50000, hargaJual: 100000, jumlahAwal: 2, sisa: 2, tanggalMasuk: new Date("2026-12-05T00:00:00Z"),
      } });
      await tx.batchStok.create({ data: {
        produkId: ban.id, cabangId: b.id, hargaBeli: 70000, hargaJual: 999000, jumlahAwal: 7, sisa: 7, tanggalMasuk: new Date("2026-12-01T00:00:00Z"),
      } });

      const ditemukan = await cariProdukKasir(tx, a.id, { q: kode });
      assert.equal(ditemukan.length, 4);
      const lokal = ditemukan.find((p) => p.id === ban.id);
      assert.equal(lokal?.stok, 2);
      assert.deepEqual(lokal?.batch, [{ sisa: 2, harga: "100000" }]);
      assert.deepEqual(lokal?.stokCabangLain, []);
      const alternatifBan = [{ cabangId: b.id, namaCabang: b.nama, jumlah: 7 }];
      assert.equal(ditemukan.find((p) => p.id === habis.id)?.stok, 0);
      assert.deepEqual(ditemukan.find((p) => p.id === habis.id)?.stokCabangLain, [{ cabangId: b.id, namaCabang: b.nama, jumlah: 3 }]);
      assert.deepEqual(ditemukan.find((p) => p.id === kosong.id)?.stokCabangLain, []);
      assert.equal(ditemukan.find((p) => p.id === jasa.id)?.stok, null);
      assert.deepEqual(ditemukan.find((p) => p.id === jasa.id)?.stokCabangLain, []);
      assert.ok(!(await cariProdukKasir(tx, a.id, {})).some((p) => p.id === habis.id));

      const [cukup] = await cariProdukKasir(tx, a.id, { produkId: [ban.id], jumlah: [2] });
      assert.deepEqual(cukup.stokCabangLain, []);
      const kurang = await cariProdukKasir(tx, a.id, { produkId: [jasa.id, ban.id], jumlah: [1, 3] });
      assert.deepEqual(kurang.find((p) => p.id === ban.id)?.stokCabangLain, alternatifBan);
      assert.deepEqual(kurang.find((p) => p.id === jasa.id)?.stokCabangLain, []);

      const [susulan] = await cariProdukKasir(tx, a.id, { produkId: [ban.id], pada: "2026-12-04T00:00:00Z" });
      assert.equal(susulan.stok, 0);
      assert.deepEqual(susulan.batch, []);
      assert.deepEqual(susulan.stokCabangLain, alternatifBan);

      await tx.stokCabang.update({ where: { produkId_cabangId: { produkId: ban.id, cabangId: a.id } }, data: { jumlah: 0 } });
      await tx.batchStok.update({ where: { id: batch.id }, data: { sisa: 0 } });
      const [diperbarui] = await cariProdukKasir(tx, a.id, { produkId: [ban.id] });
      assert.equal(diperbarui.stok, 0);
      assert.deepEqual(diperbarui.batch, []);
      assert.deepEqual(diperbarui.stokCabangLain, alternatifBan);
      throw batal;
    }, { timeout: 15000 }), (e) => e === batal);
  });
});
