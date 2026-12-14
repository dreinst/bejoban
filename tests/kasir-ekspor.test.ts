import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buatCsvPenjualan, formatWaktuCsv, type BarisEkspor } from "../src/features/kasir/csv";
import { skemaEksporKasir } from "../src/features/kasir/skema";
import { eksporPenjualan } from "../src/features/kasir/server/query-ekspor";
import type { Prisma } from "../src/generated/prisma/client";
import { GalatApi } from "../src/lib/api";

const baris: BarisEkspor = {
  detail_id: 1, nomor_transaksi: "TRX-BTU-261214-0001", status: "selesai", waktu_transaksi_wib: "2026-12-14T00:00:00+07:00",
  cabang_kode: "BTU", produk_kode: "BAN-001", nama_produk: 'Ban, "Contoh"\r\nBaru', kategori: "Ban", tipe_produk: "barang",
  merek: null, ukuran: "185/65 R15", batch_id: 21, jumlah: 2, harga_satuan: "100000", diskon_rupiah: "20000", subtotal: "180000",
};

describe("ekspor penjualan CSV", () => {
  it("mempertahankan baris batch dan nominal tersimpan tanpa mengulang total nota", () => {
    const csv = buatCsvPenjualan([baris, { ...baris, detail_id: 2, batch_id: 22, jumlah: 1, harga_satuan: "120000", diskon_rupiah: "12000", subtotal: "108000" }]);
    assert.ok(csv.startsWith("\uFEFFdetail_id,nomor_transaksi,status,waktu_transaksi_wib,cabang_kode,produk_kode,nama_produk,kategori,tipe_produk,merek,ukuran,batch_id,jumlah,harga_satuan,diskon_rupiah,subtotal\r\n"));
    assert.ok(csv.includes('"Ban, ""Contoh""\r\nBaru"'));
    assert.ok(csv.includes(",21,2,100000,20000,180000\r\n"));
    assert.ok(csv.endsWith(",22,1,120000,12000,108000\r\n"));
    assert.ok(!csv.includes("total_nota"));
  });

  it("melindungi teks formula dan mempertahankan jasa dengan batch kosong", () => {
    for (const nama of ['=HYPERLINK("x")', " +1", "-2+3", "@SUM(1)", "\t=1", "\r=1", "\n=1"]) {
      const csv = buatCsvPenjualan([{ ...baris, nama_produk: nama, tipe_produk: "jasa", batch_id: null }]);
      assert.ok(csv.includes("'" + nama.replace(/"/g, '""')));
      assert.ok(csv.includes(",,2,100000,20000,180000\r\n"));
    }
    assert.equal(buatCsvPenjualan([]).split("\r\n").length, 2);
  });

  it("mengekspor waktu WIB eksplisit pada pergantian hari UTC", () => {
    assert.equal(formatWaktuCsv(new Date("2026-12-13T17:00:00Z")), "2026-12-14T00:00:00+07:00");
    assert.equal(formatWaktuCsv(new Date("2026-12-14T16:59:59Z")), "2026-12-14T23:59:59+07:00");
  });

  it("memvalidasi tanggal kalender dan urutannya dengan status default selesai", () => {
    const sah = skemaEksporKasir.validate({ dari: "2026-12-01", sampai: "2026-12-14" });
    assert.equal(sah.error, undefined);
    assert.equal(sah.value.status, "selesai");
    assert.equal(skemaEksporKasir.validate({ dari: "2026-12-01", sampai: "2026-12-14", cabangId: "" }).error, undefined);
    for (const input of [
      {}, { dari: "2026-02-30", sampai: "2026-03-01" }, { dari: "2026-02-29", sampai: "2026-03-01" },
      { dari: "2026-12-15", sampai: "2026-12-14" }, { dari: "2026-12-01", sampai: "2026-12-14", status: "lain" },
    ]) assert.ok(skemaEksporKasir.validate(input).error);
    assert.equal(skemaEksporKasir.validate({ dari: "2024-02-29", sampai: "2024-02-29", status: "semua" }).error, undefined);
  });

  it("menolak unduhan terlalu besar alih-alih memotong data diam-diam", async () => {
    const tx = { detailTransaksi: { findMany: async () => Array(10001).fill(null) } } as unknown as Prisma.TransactionClient;
    await assert.rejects(eksporPenjualan(tx, { uid: 1, username: "owner", peran: "owner", cabangId: null }, { dari: "2026-12-01", sampai: "2026-12-14", status: "selesai" }),
      (e) => e instanceof GalatApi && e.status === 422 && e.message.includes("10.000"));
  });
});
