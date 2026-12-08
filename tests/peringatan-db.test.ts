// Tes evaluasiPeringatan terhadap MySQL sungguhan. Hanya jalan kalau DATABASE_URL_UJI diisi (database yang sudah
// di-migrate dan di-seed, JANGAN database produksi). Tes membuat produk uji sendiri lalu menghapusnya lagi.
//   DATABASE_URL_UJI="mysql://..." npm test
//
// Jumlah stok diubah langsung di baris stok_cabang produk uji (tanpa batch), karena yang diuji di sini hanya
// keputusan peringatan; mesin stok sendiri diuji di stok-db.test.ts.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { evaluasiPeringatan } from "../src/features/peringatan/server/evaluasi";

const urlUji = process.env.DATABASE_URL_UJI ?? "";

describe("evaluasiPeringatan di MySQL", { skip: urlUji === "" && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  let produkId = 0;
  let stokCabangId = 0;
  let cabangId = 0;
  const kode = `UJI-PR-${Date.now()}`;

  before(async () => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(urlUji) });
    const cabang = await db.cabang.findFirstOrThrow({ orderBy: { id: "asc" } });
    cabangId = cabang.id;
    const kategori = await db.kategori.findFirstOrThrow({ where: { pakaiStok: true } });
    const produk = await db.produk.create({
      data: { kode, nama: `Produk uji ${kode}`, kategoriId: kategori.id, aktif: false },
    });
    produkId = produk.id;
    const stok = await db.stokCabang.create({ data: { produkId, cabangId, jumlah: 10, batasMinimum: 5 } });
    stokCabangId = stok.id;
  });

  after(async () => {
    if (!db) return;
    await db.peringatanStok.deleteMany({ where: { stokCabangId } });
    await db.stokCabang.deleteMany({ where: { produkId } });
    await db.produk.deleteMany({ where: { id: produkId } });
    await db.$disconnect();
  });

  /** Meniru pemanggil sungguhan: kunci baris, ubah, lalu evaluasi di transaksi yang sama. */
  async function ubahLaluEvaluasi(perubahan: { jumlah?: number; selisih?: number; batas?: number }) {
    return db.$transaction(async (tx) => {
      const baris = await tx.$queryRaw<{ jumlah: number }[]>`
        SELECT jumlah FROM stok_cabang WHERE id = ${stokCabangId} FOR UPDATE`;
      const jumlahLama = Number(baris[0]?.jumlah ?? 0);
      const jumlahBaru = perubahan.jumlah ?? jumlahLama + (perubahan.selisih ?? 0);
      await tx.stokCabang.update({
        where: { id: stokCabangId },
        data: { jumlah: jumlahBaru, batasMinimum: perubahan.batas },
      });
      return evaluasiPeringatan(tx, stokCabangId);
    });
  }

  const jumlahAktif = () => db.peringatanStok.count({ where: { stokCabangId, status: "aktif" } });

  it("stok turun tepat ke batas → peringatan dibuka dengan event ke cabang dan owner", async () => {
    const event = await ubahLaluEvaluasi({ jumlah: 5 });
    assert.equal(event.length, 1);
    assert.equal(event[0]?.nama, "peringatan:baru");
    assert.deepEqual(event[0]?.ruang, [`cabang:${cabangId}`, "owner"]);
    assert.deepEqual(event[0]?.data, {
      id: (await db.peringatanStok.findFirstOrThrow({ where: { stokCabangId, status: "aktif" } })).id,
      produkId,
      nama: `Produk uji ${kode}`,
      cabangId,
      jumlah: 5,
      batas: 5,
    });
    assert.equal(await jumlahAktif(), 1);
  });

  it("stok turun lagi saat peringatan masih aktif → tidak membuat peringatan kedua", async () => {
    const event = await ubahLaluEvaluasi({ jumlah: 3 });
    assert.deepEqual(event, []);
    assert.equal(await jumlahAktif(), 1);
  });

  it("stok naik ke 10 → peringatan ditutup dan waktu ditutup terisi", async () => {
    const event = await ubahLaluEvaluasi({ jumlah: 10 });
    assert.equal(event[0]?.nama, "peringatan:ditutup");
    assert.equal(await jumlahAktif(), 0);
    const ditutup = await db.peringatanStok.findFirstOrThrow({ where: { stokCabangId, status: "ditutup" } });
    assert.ok(ditutup.ditutup instanceof Date);
  });

  it("stok di atas batas tanpa peringatan aktif → tidak ada perubahan", async () => {
    assert.deepEqual(await ubahLaluEvaluasi({ jumlah: 9 }), []);
    assert.equal(await jumlahAktif(), 0);
  });

  it("stok 3, batas diubah 2 → 5 → peringatan muncul tanpa transaksi stok", async () => {
    assert.deepEqual(await ubahLaluEvaluasi({ jumlah: 3, batas: 2 }), []);
    const event = await ubahLaluEvaluasi({ batas: 5 });
    assert.equal(event[0]?.nama, "peringatan:baru");
    assert.equal(await jumlahAktif(), 1);
  });

  it("batas diubah menjadi 0 → peringatan aktif ditutup", async () => {
    const event = await ubahLaluEvaluasi({ batas: 0 });
    assert.equal(event[0]?.nama, "peringatan:ditutup");
    assert.equal(await jumlahAktif(), 0);
  });

  it("dua pengurangan stok paralel ke bawah batas → hanya satu peringatan aktif", async () => {
    await ubahLaluEvaluasi({ jumlah: 6, batas: 5 });
    const hasil = await Promise.all([ubahLaluEvaluasi({ selisih: -1 }), ubahLaluEvaluasi({ selisih: -1 })]);
    const jumlahEventBaru = hasil.flat().filter((e) => e.nama === "peringatan:baru").length;
    assert.equal(jumlahEventBaru, 1);
    assert.equal(await jumlahAktif(), 1);
    const stok = await db.stokCabang.findUniqueOrThrow({ where: { id: stokCabangId } });
    assert.equal(stok.jumlah, 4);
  });
});
