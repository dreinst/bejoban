import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skemaLog } from "../src/features/log/skema";
import { judulLog, rincianLog } from "../src/features/log/format";
import { ambilLog, pilihanLog } from "../src/features/log/server/query";
import type { Prisma } from "../src/generated/prisma/client";
import { GalatApi } from "../src/lib/api";

describe("log aktivitas", () => {
  it("membatasi tanggal, halaman dan filter pengguna/aksi", () => {
    const r = skemaLog.validate({ dari: "2026-12-01", sampai: "2026-12-15", penggunaId: "12", aksi: " transaksi_dibuat " });
    assert.equal(r.error, undefined); assert.equal(r.value.halaman, 1); assert.equal(r.value.penggunaId, 12); assert.equal(r.value.aksi, "transaksi_dibuat");
    assert.equal(skemaLog.validate({ dari: "2024-01-01", sampai: "2024-12-31", aksi: "", penggunaId: "" }).error, undefined);
    for (const input of [
      { dari: "2026-02-30", sampai: "2026-03-01" }, { dari: "2026-12-16", sampai: "2026-12-15" },
      { dari: "2024-01-01", sampai: "2025-01-01" }, { dari: "2026-12-01", sampai: "2026-12-15", penggunaId: 0 },
      { dari: "2026-12-01", sampai: "2026-12-15", aksi: "x".repeat(61) }, { dari: "2026-12-01", sampai: "2026-12-15", halaman: -1 },
    ]) assert.ok(skemaLog.validate(input).error);
  });

  it("menampilkan rincian tersimpan tanpa sidik permintaan internal", () => {
    assert.equal(judulLog("harga_batch_diubah"), "Harga batch diubah");
    assert.equal(judulLog("hargaLama"), "Harga lama");
    assert.deepEqual(rincianLog({ nomor: "TRX-01", sidikInput: "hash-internal", aktif: false, catatan: null, sebelum: { harga: 100 } }), [
      { label: "Nomor", nilai: "TRX-01" }, { label: "Aktif", nilai: "Tidak" }, { label: "Catatan", nilai: "—" }, { label: "Sebelum", nilai: '{\n  "harga": 100\n}' },
    ]);
    assert.deepEqual(rincianLog(null), []);
    assert.deepEqual(rincianLog("Catatan lama"), [{ label: "Keterangan", nilai: "Catatan lama" }]);
  });

  it("menolak admin sebelum membaca log maupun pilihan pengguna", async () => {
    const tx = {} as Prisma.TransactionClient;
    const admin = { uid: 1, username: "admin", peran: "admin" as const, cabangId: 1 };
    const ditolak = (e: unknown) => e instanceof GalatApi && e.status === 403;
    await assert.rejects(ambilLog(tx, admin, { dari: "2026-12-01", sampai: "2026-12-15", halaman: 1 }), ditolak);
    await assert.rejects(pilihanLog(tx, admin), ditolak);
  });
});
