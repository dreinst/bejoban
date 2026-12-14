import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Prisma } from "../src/generated/prisma/client";
import type { Sesi } from "../src/features/auth/peran";
import { daftarTransaksi, detailTransaksi } from "../src/features/kasir/server/query-transaksi";
import { GalatApi } from "../src/lib/api";

const admin: Sesi = { uid: 1, username: "admin", peran: "admin", cabangId: 1 };
const owner: Sesi = { ...admin, peran: "owner", cabangId: null };

// Reader memori ini hanya menggantikan I/O; query tetap wajib memasang pembatas cabang.
function readerNota() {
  const nota = {
    id: 7, nomor: "TRX-UJI-7", nomorManual: "MAN-CAB2-0007", cabangId: 2, waktuTransaksi: new Date("2026-12-14T03:00:00Z"),
    total: new Prisma.Decimal(100000), status: "selesai", metodeBayar: "tunai", alasanVoid: null,
    cabang: { nama: "Karanglo" }, pengguna: { username: "admin.karanglo" },
    detail: [{ id: 8, batchId: null, jumlah: 2, hargaSatuan: new Prisma.Decimal(50000), diskon: new Prisma.Decimal(0), subtotal: new Prisma.Decimal(100000), produk: { kode: "JASA-UJI", nama: "Pemasangan", kategori: { tipe: "jasa" } } }],
  };
  type Where = { id?: number; cabangId?: number; nomor?: { contains: string }; nomorManual?: { contains: string }; OR?: Where[] };
  const cocok = (where: Where): boolean => (where.id === undefined || where.id === nota.id) &&
    (where.cabangId === undefined || where.cabangId === nota.cabangId) &&
    (!where.nomor || nota.nomor.includes(where.nomor.contains)) &&
    (!where.nomorManual || nota.nomorManual.includes(where.nomorManual.contains)) &&
    (!where.OR || where.OR.some(cocok));
  return { transaksi: {
    findFirst: async ({ where }: { where: Where }) => cocok(where) ? nota : null,
    count: async ({ where }: { where: Where }) => cocok(where) ? 1 : 0,
    findMany: async ({ where, skip }: { where: Where; skip: number }) => cocok(where) && skip === 0 ? [nota] : [],
  } } as unknown as Prisma.TransactionClient;
}

describe("akses nota kasir", () => {
  it("admin tidak membaca nota cabang lain meskipun tahu idnya", async () => {
    assert.equal(await detailTransaksi(readerNota(), admin, 7), null);
    assert.equal((await daftarTransaksi(readerNota(), admin, { halaman: 1 })).meta.total, 0);
  });

  it("admin cabang asal dan owner membaca nominal yang tersimpan", async () => {
    for (const sesi of [{ ...admin, cabangId: 2 }, owner]) {
      const nota = await detailTransaksi(readerNota(), sesi, 7);
      assert.equal(nota?.total, "100000");
      assert.equal(nota.detail[0].hargaSatuan, "50000");
      assert.equal(nota.detail[0].batchId, null);
      assert.equal(nota.waktuTransaksi, "2026-12-14T03:00:00.000Z");
    }
  });

  it("menolak saringan cabang lain dan admin tanpa cabang", async () => {
    for (const sesi of [admin, { ...admin, cabangId: null }]) {
      await assert.rejects(daftarTransaksi(readerNota(), sesi, { halaman: 1, cabangId: 2 }), (e) => e instanceof GalatApi && e.status === 403);
    }
  });

  it("pencarian nomor dan halaman di luar batas tetap konsisten", async () => {
    const hasil = await daftarTransaksi(readerNota(), owner, { halaman: 99, q: "UJI-7" });
    assert.equal(hasil.meta.halaman, 1);
    assert.equal(hasil.data[0].nomor, "TRX-UJI-7");
    assert.equal((await daftarTransaksi(readerNota(), owner, { halaman: 1, q: "TIDAK-ADA" })).data.length, 0);
  });

  it("nomor manual dapat dicari tanpa mengetahui nomor nota sistem", async () => {
    const hasil = await daftarTransaksi(readerNota(), owner, { halaman: 1, q: "MAN-CAB2-0007" });
    assert.equal(hasil.meta.total, 1);
  });
});
