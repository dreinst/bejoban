import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skemaLaporan } from "../src/features/laporan/skema";
import { gabungkanRekap, ambilLaporan } from "../src/features/laporan/server/query";
import { menuPeran } from "../src/features/auth/peran";
import { Prisma } from "../src/generated/prisma/client";
import { GalatApi } from "../src/lib/api";

describe("laporan dan rekap", () => {
  it("memvalidasi tanggal WIB, 366 hari inklusif, dan pilihan kelompok", () => {
    const r = skemaLaporan.validate({ dari: "2026-12-01", sampai: "2026-12-15" });
    assert.equal(r.error, undefined);
    assert.equal(r.value.kelompok, "harian");
    assert.equal(r.value.halamanStok, 1);
    assert.equal(skemaLaporan.validate({ dari: "2024-01-01", sampai: "2024-12-31", kelompok: "bulanan" }).error, undefined);
    for (const input of [
      { dari: "2026-02-30", sampai: "2026-03-01" }, { dari: "2026-12-16", sampai: "2026-12-15" },
      { dari: "2024-01-01", sampai: "2025-01-01" }, { dari: "2026-12-01", sampai: "2026-12-15", kelompok: "mingguan" },
    ]) assert.ok(skemaLaporan.validate(input).error);
  });

  it("menjumlahkan total nota sekali dan menjaga presisi agregat rupiah besar", () => {
    const r = gabungkanRekap([
      { periode: "2026-12-01", cabangId: 1, cabang: "Batu", nota: "2", penjualan: "9999999999999999" },
      { periode: "2026-12-02", cabangId: 1, cabang: "Batu", nota: "1", penjualan: "2" },
    ], [{ periode: "2026-12-01", cabangId: 1, barang: "3", jasa: "2", diskon: "42000" }]);
    assert.equal(r.ringkasan.penjualan, "10000000000000001");
    assert.equal(r.ringkasan.nota, "3");
    assert.equal(r.ringkasan.subtotal, "10000000000042001");
    assert.equal(r.ringkasan.barang, "3");
    assert.equal(r.baris[1].diskon, "0");
    assert.equal(gabungkanRekap([], []).ringkasan.penjualan, "0");
  });

  it("membatasi laporan dan menu hanya untuk owner", async () => {
    await assert.rejects(ambilLaporan({} as Prisma.TransactionClient, { uid: 1, username: "admin", peran: "admin", cabangId: 1 },
      { dari: "2026-12-01", sampai: "2026-12-15", kelompok: "harian", halamanStok: 1 }), (e) => e instanceof GalatApi && e.status === 403);
    assert.ok(menuPeran("owner").some((m) => m.jalur === "/laporan"));
    assert.ok(!menuPeran("admin").some((m) => m.jalur === "/laporan"));
  });

  it("mengubah agregat Decimal sangat besar menjadi integer tanpa notasi ilmiah", async () => {
    const hasil = [
      [{ periode: "2026-12-01", cabangId: 1, cabang: "Batu", nota: BigInt(1), penjualan: new Prisma.Decimal("1000000000000000000000") }],
      [{ periode: "2026-12-01", cabangId: 1, barang: new Prisma.Decimal(1), jasa: new Prisma.Decimal(0), diskon: new Prisma.Decimal(0) }],
      [{ masuk: new Prisma.Decimal("1000000000000000000000"), keluar: new Prisma.Decimal(1), total: BigInt(0) }], [],
    ];
    const tx = { $queryRaw: async () => hasil.shift() } as unknown as Prisma.TransactionClient;
    const r = await ambilLaporan(tx, { uid: 1, username: "owner", peran: "owner", cabangId: null },
      { dari: "2026-12-01", sampai: "2026-12-15", kelompok: "harian", halamanStok: 1 });
    assert.equal(r.penjualan.ringkasan.penjualan, "1000000000000000000000");
    assert.equal(r.stok.ringkasan.bersih, "999999999999999999999");
  });
});
