// Kelola pengguna terhadap MySQL uji. Kasus dalam transaksi yang dibatalkan di akhir, kecuali uji dua owner
// bersamaan yang butuh dua transaksi sungguhan; datanya dibersihkan dan owner lain dikembalikan di `finally`.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import {
  buatPenggunaTx,
  gantiSandiPenggunaTx,
  gantiSandiSendiriTx,
  ubahPenggunaTx,
} from "../src/features/pengguna/server/pengguna-tx";
import { GalatApi } from "../src/lib/api";

const url = process.env.DATABASE_URL_UJI;
const BATAL = new Error("rollback fixture pengguna");
const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("kelola pengguna di MySQL", { skip: !url && "DATABASE_URL_UJI tidak diisi" }, () => {
  let db: PrismaClient;
  before(() => {
    db = new PrismaClient({ adapter: new PrismaMariaDb(url!) });
  });
  after(async () => {
    await db?.$disconnect();
  });

  /** Jalankan isi di transaksi lalu batalkan, supaya database uji kembali seperti semula. */
  async function dalamRollback(isi: (tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0], kode: string) => Promise<void>) {
    await assert.rejects(
      db.$transaction(async (tx) => {
        await isi(tx, randomUUID().slice(0, 8));
        throw BATAL;
      }),
      (e) => e === BATAL,
    );
  }

  const galat = (status: number, kolom: string) => (e: unknown) =>
    e instanceof GalatApi && e.status === status && e.detail?.[kolom] !== undefined;

  it("username unik tanpa peduli huruf besar, dan log tidak memuat sandi atau hash", async () => {
    await dalamRollback(async (tx, kode) => {
      const pemilik = await tx.pengguna.create({ data: { username: `pg.owner.${kode}`, passwordHash: "x", peran: "owner" } });
      const sesi: Sesi = { uid: pemilik.id, username: pemilik.username, peran: "owner", cabangId: null };
      const cabang = await tx.cabang.findFirstOrThrow({ select: { id: true } });
      const input = { nama: "Rina", username: `pg.rina.${kode}`, peran: "admin" as const, cabangId: cabang.id, sandi: "sandi-awal-123" };
      const baru = await buatPenggunaTx(tx, sesi, input);
      assert.equal(baru.nama, "Rina");
      await assert.rejects(buatPenggunaTx(tx, sesi, { ...input, username: input.username.toUpperCase() }), galat(409, "username"));

      const tersimpan = await tx.pengguna.findUniqueOrThrow({ where: { id: baru.id } });
      assert.ok(await bcrypt.compare("sandi-awal-123", tersimpan.passwordHash));
      const log = await tx.logAktivitas.findFirstOrThrow({ where: { penggunaId: pemilik.id, aksi: "pengguna_dibuat" } });
      const teks = JSON.stringify(log.detail);
      assert.ok(!teks.includes("sandi-awal-123") && !teks.includes(tersimpan.passwordHash));
    });
  });

  it("cabang wajib untuk admin, termasuk owner yang diturunkan jadi admin", async () => {
    await dalamRollback(async (tx, kode) => {
      const pemilik = await tx.pengguna.create({ data: { username: `pg.owner.${kode}`, passwordHash: "x", peran: "owner" } });
      const sesi: Sesi = { uid: pemilik.id, username: pemilik.username, peran: "owner", cabangId: null };
      await assert.rejects(
        buatPenggunaTx(tx, sesi, { nama: "A", username: `pg.a.${kode}`, peran: "admin", cabangId: null, sandi: "sandi-awal-123" }),
        galat(422, "cabangId"),
      );
      const lain = await tx.pengguna.create({ data: { username: `pg.owner2.${kode}`, passwordHash: "x", peran: "owner" } });
      await assert.rejects(ubahPenggunaTx(tx, sesi, lain.id, { peran: "admin" }), galat(422, "cabangId"));
      const cabang = await tx.cabang.findFirstOrThrow({ select: { id: true } });
      const turun = await ubahPenggunaTx(tx, sesi, lain.id, { peran: "admin", cabangId: cabang.id });
      assert.equal(turun.cabangId, cabang.id);
    });
  });

  it("owner aktif terakhir tidak bisa dinonaktifkan atau diturunkan, admin bisa", async () => {
    await dalamRollback(async (tx, kode) => {
      // Owner lain di database uji dimatikan dulu di dalam transaksi ini (ikut dibatalkan di akhir).
      await tx.pengguna.updateMany({ where: { peran: "owner" }, data: { aktif: false } });
      const a = await tx.pengguna.create({ data: { username: `pg.a.${kode}`, passwordHash: "x", peran: "owner" } });
      const b = await tx.pengguna.create({ data: { username: `pg.b.${kode}`, passwordHash: "x", peran: "owner" } });
      const sesiA: Sesi = { uid: a.id, username: a.username, peran: "owner", cabangId: null };
      await assert.rejects(ubahPenggunaTx(tx, sesiA, a.id, { aktif: false }), galat(422, "aktif"));

      await ubahPenggunaTx(tx, sesiA, b.id, { aktif: false });
      const log = await tx.logAktivitas.findFirstOrThrow({ where: { penggunaId: a.id }, orderBy: { id: "desc" } });
      assert.equal(log.aksi, "pengguna_dinonaktifkan");

      // a kini owner aktif terakhir. Lewat aplikasi, pelakunya selalu owner aktif juga, jadi keadaan ini hanya
      // muncul saat dua owner berubah bersamaan (uji terakhir). Di sini pelaku b dibuat langsung untuk menguji aturannya.
      const sesiB: Sesi = { uid: b.id, username: b.username, peran: "owner", cabangId: null };
      await assert.rejects(ubahPenggunaTx(tx, sesiB, a.id, { aktif: false }), galat(422, "aktif"));
      const cabang = await tx.cabang.findFirstOrThrow({ select: { id: true } });
      await assert.rejects(ubahPenggunaTx(tx, sesiB, a.id, { peran: "admin", cabangId: cabang.id }), galat(422, "peran"));
      assert.equal((await tx.pengguna.findUniqueOrThrow({ where: { id: a.id } })).aktif, true);

      const admin = await tx.pengguna.create({
        data: { username: `pg.admin.${kode}`, passwordHash: "x", peran: "admin", cabangId: cabang.id },
      });
      assert.equal((await ubahPenggunaTx(tx, sesiB, admin.id, { aktif: false })).aktif, false);
      assert.equal((await ubahPenggunaTx(tx, sesiB, admin.id, { aktif: true })).aktif, true);
    });
  });

  it("ganti sandi sendiri butuh sandi lama yang benar; owner tidak mereset sandinya sendiri", async () => {
    await dalamRollback(async (tx, kode) => {
      const hashLama = await bcrypt.hash("sandi-lama-123", 4);
      const akun = await tx.pengguna.create({ data: { username: `pg.s.${kode}`, passwordHash: hashLama, peran: "owner" } });
      const sesi: Sesi = { uid: akun.id, username: akun.username, peran: "owner", cabangId: null };

      assert.equal(await gantiSandiSendiriTx(tx, sesi, { sandiLama: "salah-sekali", sandiBaru: "sandi-baru-456" }), false);
      assert.equal((await tx.pengguna.findUniqueOrThrow({ where: { id: akun.id } })).passwordHash, hashLama);

      assert.equal(await gantiSandiSendiriTx(tx, sesi, { sandiLama: "sandi-lama-123", sandiBaru: "sandi-baru-456" }), true);
      const baru = await tx.pengguna.findUniqueOrThrow({ where: { id: akun.id } });
      assert.ok(await bcrypt.compare("sandi-baru-456", baru.passwordHash));
      const log = await tx.logAktivitas.findFirstOrThrow({ where: { penggunaId: akun.id, aksi: "sandi_diganti" } });
      assert.ok(!JSON.stringify(log.detail).includes(baru.passwordHash));

      await assert.rejects(gantiSandiPenggunaTx(tx, sesi, akun.id, "sandi-reset-789"), galat(422, "sandiBaru"));
    });
  });

  it("dua owner yang saling menonaktifkan bersamaan: hanya satu yang berhasil", async () => {
    const kode = randomUUID().slice(0, 8);
    const ownerLain = await db.pengguna.findMany({ where: { peran: "owner", aktif: true }, select: { id: true } });
    const idLain = ownerLain.map((o) => o.id);
    let dibuat: number[] = [];
    try {
      await db.pengguna.updateMany({ where: { id: { in: idLain } }, data: { aktif: false } });
      const a = await db.pengguna.create({ data: { username: `pg.ka.${kode}`, passwordHash: "x", peran: "owner" } });
      const b = await db.pengguna.create({ data: { username: `pg.kb.${kode}`, passwordHash: "x", peran: "owner" } });
      dibuat = [a.id, b.id];
      const sesiA: Sesi = { uid: a.id, username: a.username, peran: "owner", cabangId: null };
      const sesiB: Sesi = { uid: b.id, username: b.username, peran: "owner", cabangId: null };
      // Transaksi pertama menahan commit sebentar supaya yang kedua pasti berjalan saat yang pertama belum selesai.
      const pertama = db.$transaction(async (tx) => {
        await ubahPenggunaTx(tx, sesiA, b.id, { aktif: false });
        await tunggu(400);
      });
      await tunggu(100);
      const kedua = db.$transaction((tx) => ubahPenggunaTx(tx, sesiB, a.id, { aktif: false }));
      const hasil = await Promise.allSettled([pertama, kedua]);
      assert.equal(hasil[0].status, "fulfilled");
      assert.equal(hasil[1].status, "rejected");
      assert.equal(await db.pengguna.count({ where: { id: { in: dibuat }, aktif: true } }), 1);
    } finally {
      await db.logAktivitas.deleteMany({ where: { penggunaId: { in: dibuat } } });
      await db.pengguna.deleteMany({ where: { id: { in: dibuat } } });
      await db.pengguna.updateMany({ where: { id: { in: idLain } }, data: { aktif: true } });
    }
  });
});
