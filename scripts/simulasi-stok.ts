// Simulasi perubahan stok untuk mencoba tampilan real-time sebelum kasir dan barang masuk selesai.
// Memakai mesin stok yang sama (src/features/stok/mutasi.ts), termasuk pemeriksaan hak akses cabang.
// Halaman Stok lintas cabang yang sedang terbuka akan berubah sendiri dalam kurang dari 1 detik.
//
//   npm run simulasi:stok -- --sebagai admin.karanglo.contoh --kode BAN-001 --jual 2
//   npm run simulasi:stok -- --sebagai owner.contoh --kode BAN-001 --cabang 2 --masuk 5
//
// Tanpa --cabang, cabang mengikuti akun admin. Owner wajib menyebut --cabang. Hanya untuk database lokal.
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { kurangiStokFifo, tambahStokBatch } from "../src/features/stok/mutasi";

const { values } = parseArgs({
  options: {
    sebagai: { type: "string" },
    kode: { type: "string" },
    cabang: { type: "string" },
    jual: { type: "string" },
    masuk: { type: "string" },
  },
});

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Simulasi tidak boleh dijalankan di produksi.");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi.");
  if (!values.sebagai || !values.kode || (!values.jual && !values.masuk)) {
    throw new Error("Pakai: --sebagai <username> --kode <kode produk> (--jual N | --masuk N) [--cabang <id>]");
  }
  const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });
  try {
    const akun = await db.pengguna.findUniqueOrThrow({ where: { username: values.sebagai } });
    const produk = await db.produk.findUniqueOrThrow({ where: { kode: values.kode } });
    const cabangId = values.cabang ? Number(values.cabang) : akun.cabangId;
    if (!cabangId) throw new Error("Owner wajib menyebut --cabang.");
    const pelaku = { uid: akun.id, peran: akun.peran, cabangId: akun.peran === "owner" ? null : akun.cabangId };
    const ref = `SIMULASI-${Date.now().toString(36).toUpperCase()}`;

    if (values.jual) {
      const potongan = await db.$transaction((tx) =>
        kurangiStokFifo(tx, pelaku, { produkId: produk.id, cabangId, jumlah: Number(values.jual), tipe: "jual", refId: ref }),
      );
      console.log(`Terjual ${values.jual} ${produk.nama} di cabang ${cabangId} (${ref}). Potongan per batch:`, potongan);
    } else {
      const jumlah = Number(values.masuk);
      const hargaJual = Number(produk.hargaAcuan ?? 0);
      await db.$transaction(async (tx) => {
        const bm = await tx.barangMasuk.create({
          data: { nomorPenerimaan: ref, pemasok: "Simulasi", jenisPemasok: "distributor", penggunaId: akun.id, tanggalTerima: new Date() },
        });
        const pcs = await tx.satuan.findUniqueOrThrow({ where: { nama: "pcs" } });
        const detail = await tx.detailBarangMasuk.create({
          data: {
            barangMasukId: bm.id,
            produkId: produk.id,
            cabangId,
            jumlah,
            hargaBeli: hargaJual,
            hargaJual,
            satuanId: pcs.id,
            jumlahSatuan: jumlah,
            isiSatuan: 1,
            hargaBeliSatuan: hargaJual,
          },
        });
        await tambahStokBatch(tx, pelaku, {
          detailBarangMasukId: detail.id,
          produkId: produk.id,
          cabangId,
          jumlah,
          hargaBeli: hargaJual,
          hargaJual,
          tanggalMasuk: new Date(),
          refId: ref,
        });
      });
      console.log(`Masuk ${jumlah} ${produk.nama} di cabang ${cabangId} (${ref}).`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((e: Error) => {
  console.error(`Gagal: ${e.message}`);
  process.exitCode = 1;
});
