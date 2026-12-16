import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { simpanTransaksiTx } from "../src/features/kasir/server/simpan-tx";
import { opsiTransaksiStok } from "../src/features/stok/mutasi";
import { simpanBatasTx } from "../src/features/peringatan/server/batas-tx";
import { evaluasiPeringatan } from "../src/features/peringatan/server/evaluasi";

const url = process.env.DATABASE_URL_UJI;
describe("peringatan pada penjualan serentak di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => { db = new PrismaClient({ adapter: new PrismaMariaDb(url!) }); });
  after(async () => { await db?.$disconnect(); });

  it("hanya membuat satu peringatan aktif meski dua kasir sudah membaca master sebelum menunggu stok", async () => {
    const kode = randomUUID().slice(0, 8);
    const c = await db.cabang.create({ data: { kode: kode.slice(0, 5), nama: `Serentak ${kode}`, alamat: "Fixture" } });
    let uid: number | undefined, kategoriId: number | undefined, produkId: number | undefined, produkKeduaId: number | undefined;
    try {
      const akun = await db.pengguna.create({ data: { username: `serentak.${kode}`, passwordHash: "fixture", peran: "admin", cabangId: c.id } }); uid = akun.id;
      const kategori = await db.kategori.create({ data: { nama: `Serentak ${kode}`, tipe: "barang", pakaiStok: true } }); kategoriId = kategori.id;
      const produk = await db.produk.create({ data: { kode: `SR-${kode}`, nama: "Barang serentak", kategoriId } }); produkId = produk.id;
      const stok = await db.stokCabang.create({ data: { produkId, cabangId: c.id, jumlah: 3, batasMinimum: 2 } });
      await db.batchStok.create({ data: { produkId, cabangId: c.id, hargaBeli: 50, hargaJual: 100, jumlahAwal: 3, sisa: 3, tanggalMasuk: new Date("2026-01-01Z") } });
      let siap = 0, lanjut!: () => void;
      const keduanyaMembaca = new Promise<void>((resolve) => { lanjut = resolve; });
      const hasil = await Promise.allSettled([0, 1].map(() => db.$transaction(async (tx) => {
        // Kedua kasir membaca master sebelum salah satu transaksi melakukan commit.
        await tx.cabang.findUniqueOrThrow({ where: { id: c.id } });
        if (++siap === 2) lanjut();
        await keduanyaMembaca;
        return simpanTransaksiTx(tx, { uid: akun.id, peran: "admin", cabangId: c.id }, c.id, {
          metodeBayar: "tunai", perkiraanTotal: "100", idempotencyKey: randomUUID(), baris: [{ produkId: produk.id, jumlah: 1 }],
        });
      }, { ...opsiTransaksiStok, timeout: 15000 })));
      for (const r of hasil) if (r.status === "rejected") throw r.reason;
      assert.equal((await db.stokCabang.findUniqueOrThrow({ where: { id: stok.id } })).jumlah, 1);
      assert.equal(await db.transaksi.count({ where: { cabangId: c.id } }), 2);
      assert.equal(await db.peringatanStok.count({ where: { stokCabangId: stok.id, status: "aktif" } }), 1);
      await db.$transaction((tx) => simpanBatasTx(tx, [{ produkId: produk.id, batas: 0 }]), opsiTransaksiStok);
      siap = 0;
      const batasSiap = new Promise<void>((resolve) => { lanjut = resolve; });
      await Promise.all([3, 4].map((batas) => db.$transaction(async (tx) => {
        await tx.cabang.findUniqueOrThrow({ where: { id: c.id } });
        if (++siap === 2) lanjut();
        await batasSiap;
        return simpanBatasTx(tx, [{ produkId: produk.id, batas }]);
      }, { ...opsiTransaksiStok, timeout: 15000 })));
      assert.equal(await db.peringatanStok.count({ where: { stokCabangId: stok.id, status: "aktif" } }), 1);

      // Dua peringatan pertama pada produk berbeda tidak perlu mengunci gap indeks peringatan.
      await db.$transaction((tx) => simpanBatasTx(tx, [{ produkId: produk.id, batas: 0 }]), opsiTransaksiStok);
      const kedua = await db.produk.create({ data: { kode: `SR-2-${kode}`, nama: "Barang serentak kedua", kategoriId } }); produkKeduaId = kedua.id;
      const stokKedua = await db.stokCabang.create({ data: { produkId: kedua.id, cabangId: c.id, jumlah: 1, batasMinimum: 0 } });
      siap = 0;
      const stokSiap = new Promise<void>((resolve) => { lanjut = resolve; });
      await Promise.all([stok.id, stokKedua.id].map((id) => db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM stok_cabang WHERE id = ${id} FOR UPDATE`;
        await tx.stokCabang.update({ where: { id }, data: { batasMinimum: 2 } });
        if (++siap === 2) lanjut();
        await stokSiap;
        return evaluasiPeringatan(tx, id);
      }, { ...opsiTransaksiStok, timeout: 15000 })));
      assert.equal(await db.peringatanStok.count({ where: { stokCabangId: { in: [stok.id, stokKedua.id] }, status: "aktif" } }), 2);
    } finally {
      if (produkId) {
        await db.peringatanStok.deleteMany({ where: { stokCabang: { produkId } } });
        await db.detailTransaksi.deleteMany({ where: { produkId } });
        await db.bukuStok.deleteMany({ where: { produkId } });
        await db.batchStok.deleteMany({ where: { produkId } });
        await db.stokCabang.deleteMany({ where: { produkId } });
        await db.produk.delete({ where: { id: produkId } });
      }
      if (produkKeduaId) {
        await db.peringatanStok.deleteMany({ where: { stokCabang: { produkId: produkKeduaId } } });
        await db.stokCabang.deleteMany({ where: { produkId: produkKeduaId } });
        await db.produk.delete({ where: { id: produkKeduaId } });
      }
      if (uid) { await db.logAktivitas.deleteMany({ where: { penggunaId: uid } }); await db.transaksi.deleteMany({ where: { penggunaId: uid } }); await db.pengguna.delete({ where: { id: uid } }); }
      if (kategoriId) await db.kategori.delete({ where: { id: kategoriId } });
      await db.nomorUrut.deleteMany({ where: { cabangId: c.id } });
      await db.cabang.delete({ where: { id: c.id } });
    }
  });
});
