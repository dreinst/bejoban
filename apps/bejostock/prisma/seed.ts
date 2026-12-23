// Seed DATA CONTOH buatan, bukan data asli toko Bejo Ban.
// Merek, ukuran, harga, dan stok di sini fiktif, hanya supaya halaman bisa dicoba.
// Sandi akun uji diambil dari env SEED_PASSWORD.
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedContohAndrew } from "./seed-contoh-andrew";

const url = process.env.DATABASE_URL;
const sandi = process.env.SEED_PASSWORD;
if (!url) throw new Error("DATABASE_URL belum diisi.");
if (!sandi) throw new Error("SEED_PASSWORD belum diisi di .env (sandi untuk akun uji).");

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(url) });

const NOMOR_BARANG_MASUK = "BM-CONTOH-001";

async function main() {
  const hash = await bcrypt.hash(sandi!, 10);

  // Cabang
  const batu = await prisma.cabang.upsert({
    where: { id: 1 },
    update: { kode: "BTU" },
    create: { id: 1, kode: "BTU", nama: "Toko Utama", alamat: "Alamat contoh, Kota Batu" },
  });
  const karanglo = await prisma.cabang.upsert({
    where: { id: 2 },
    update: { kode: "KRG" },
    create: { id: 2, kode: "KRG", nama: "Karanglo", alamat: "Alamat contoh, Karanglo" },
  });

  // Satuan. Stok selalu disimpan dalam pcs; lusin dan karton hanya untuk input dan tampilan.
  const daftarSatuan = [
    { nama: "pcs", isiTetap: 1 },
    { nama: "lusin", isiTetap: 12 },
    { nama: "karton", isiTetap: null }, // isi diatur per produk
  ];
  for (const s of daftarSatuan) {
    await prisma.satuan.upsert({ where: { nama: s.nama }, update: {}, create: s });
  }
  const pcs = await prisma.satuan.findUniqueOrThrow({ where: { nama: "pcs" } });
  const karton = await prisma.satuan.findUniqueOrThrow({ where: { nama: "karton" } });

  // Akun uji. Nama orangnya fiktif.
  const NAMA_CONTOH = {
    "owner.contoh": "Bejo Santoso",
    "admin.batu.contoh": "Rina Wulandari",
    "admin.karanglo.contoh": "Dimas Pratama",
  };
  const owner = await prisma.pengguna.upsert({
    where: { username: "owner.contoh" },
    update: { passwordHash: hash },
    create: {
      username: "owner.contoh",
      nama: NAMA_CONTOH["owner.contoh"],
      passwordHash: hash,
      peran: "owner",
      cabangId: null,
    },
  });
  await prisma.pengguna.upsert({
    where: { username: "admin.batu.contoh" },
    update: { passwordHash: hash },
    create: {
      username: "admin.batu.contoh",
      nama: NAMA_CONTOH["admin.batu.contoh"],
      passwordHash: hash,
      peran: "admin",
      cabangId: batu.id,
    },
  });
  await prisma.pengguna.upsert({
    where: { username: "admin.karanglo.contoh" },
    update: { passwordHash: hash },
    create: {
      username: "admin.karanglo.contoh",
      nama: NAMA_CONTOH["admin.karanglo.contoh"],
      passwordHash: hash,
      peran: "admin",
      cabangId: karanglo.id,
    },
  });
  // Database lama yang dibuat sebelum kolom nama ada: isi nama hanya kalau masih kosong, jangan timpa nama yang sudah diubah.
  for (const [username, nama] of Object.entries(NAMA_CONTOH)) {
    await prisma.pengguna.updateMany({ where: { username, nama: null }, data: { nama } });
  }

  // Kategori
  const daftarKategori = [
    { id: 1, nama: "Ban", tipe: "barang", pakaiStok: true },
    { id: 2, nama: "Velg", tipe: "barang", pakaiStok: true },
    { id: 3, nama: "Oli", tipe: "barang", pakaiStok: true },
    { id: 4, nama: "Variasi", tipe: "barang", pakaiStok: true },
    { id: 5, nama: "Jasa servis", tipe: "jasa", pakaiStok: false },
  ] as const;
  for (const k of daftarKategori) {
    await prisma.kategori.upsert({ where: { id: k.id }, update: {}, create: { ...k } });
  }

  // Produk fiktif
  const daftarProduk = [
    { kode: "BAN-001", nama: "Ban Contoh A 185/65 R15", kategoriId: 1, merek: "Merek Contoh A", ukuran: "185/65 R15", harga: 850000 },
    { kode: "BAN-002", nama: "Ban Contoh B 195/65 R15", kategoriId: 1, merek: "Merek Contoh B", ukuran: "195/65 R15", harga: 880000 },
    { kode: "BAN-003", nama: "Ban Contoh C 205/55 R16", kategoriId: 1, merek: "Merek Contoh C", ukuran: "205/55 R16", harga: 1050000 },
    { kode: "VLG-001", nama: "Velg Contoh 15 inci", kategoriId: 2, merek: "Merek Contoh D", ukuran: "15 inci", harga: 1200000 },
    { kode: "OLI-001", nama: "Oli Contoh 1L", kategoriId: 3, merek: "Merek Contoh E", ukuran: "1 liter", harga: 98000 },
    { kode: "JSA-001", nama: "Jasa pasang dan balancing", kategoriId: 5, merek: null, ukuran: null, harga: 50000 },
  ];
  const produk = [];
  for (const p of daftarProduk) {
    produk.push(
      await prisma.produk.upsert({
        where: { kode: p.kode },
        update: {},
        create: {
          kode: p.kode,
          nama: p.nama,
          kategoriId: p.kategoriId,
          merek: p.merek,
          ukuran: p.ukuran,
          hargaAcuan: p.harga,
        },
      }),
    );
  }
  const barang = produk.filter((p) => p.kategoriId !== 5);

  // Barang masuk awal: satu batch per produk per cabang. Dilewati kalau sudah pernah di-seed.
  const sudahAda = await prisma.barangMasuk.findUnique({
    where: { nomorPenerimaan: NOMOR_BARANG_MASUK },
  });
  if (!sudahAda) {
    const tanggalTerima = new Date("2026-11-01T03:00:00.000Z");
    const bm = await prisma.barangMasuk.create({
      data: {
        nomorPenerimaan: NOMOR_BARANG_MASUK,
        pemasok: "Distributor Contoh",
        jenisPemasok: "distributor",
        penggunaId: owner.id,
        tanggalPesan: new Date("2026-10-25"),
        tanggalTerima,
      },
    });

    for (const cabang of [batu, karanglo]) {
      for (const [i, p] of barang.entries()) {
        const jumlah = cabang.id === batu.id ? 10 + i * 2 : 6 + i;
        const hargaJual = Number(p.hargaAcuan);
        const hargaBeli = Math.round((hargaJual * 0.85) / 1000) * 1000;

        const detail = await prisma.detailBarangMasuk.create({
          data: {
            barangMasukId: bm.id,
            produkId: p.id,
            cabangId: cabang.id,
            jumlah,
            hargaBeli,
            hargaJual,
            satuanId: pcs.id,
            jumlahSatuan: jumlah,
            isiSatuan: 1,
            hargaBeliSatuan: hargaBeli,
          },
        });
        const batch = await prisma.batchStok.create({
          data: {
            detailBarangMasukId: detail.id,
            produkId: p.id,
            cabangId: cabang.id,
            hargaBeli,
            hargaJual,
            jumlahAwal: jumlah,
            sisa: jumlah,
            tanggalMasuk: tanggalTerima,
          },
        });
        await prisma.stokCabang.upsert({
          where: { produkId_cabangId: { produkId: p.id, cabangId: cabang.id } },
          update: { jumlah },
          create: { produkId: p.id, cabangId: cabang.id, jumlah, batasMinimum: 5 },
        });
        await prisma.bukuStok.create({
          data: {
            produkId: p.id,
            cabangId: cabang.id,
            batchId: batch.id,
            tipe: "masuk",
            perubahan: jumlah,
            saldoAkhir: jumlah,
            refId: NOMOR_BARANG_MASUK,
            waktu: tanggalTerima,
          },
        });
      }
    }

    for (const p of produk) {
      await prisma.riwayatHarga.create({
        data: { produkId: p.id, harga: Number(p.hargaAcuan), berlakuMulai: tanggalTerima },
      });
    }
  }

  // Kalender contoh: Natal 2026 dan 14 hari menjelang libur.
  const natal = new Date("2026-12-25");
  await prisma.kalender.upsert({
    where: { tanggal: natal },
    update: {},
    create: { tanggal: natal, liburNasional: true, keterangan: "Hari Natal" },
  });
  for (let h = 1; h <= 14; h++) {
    const tanggal = new Date(natal.getTime() - h * 24 * 60 * 60 * 1000);
    await prisma.kalender.upsert({
      where: { tanggal },
      update: {},
      create: { tanggal, menjelangLibur: true, keterangan: "Menjelang libur Natal" },
    });
  }

  // Data contoh fitur Andrew: batch kedua (FIFO), penjualan contoh, dan hasil model contoh berlabel.
  await seedContohAndrew(prisma);

  // Satuan per produk: pcs isi 1 untuk setiap produk barang, ditambah karton isi 12 untuk oli (contoh).
  const semuaBarang = await prisma.produk.findMany({
    where: { kategori: { pakaiStok: true } },
    select: { id: true, kategori: { select: { nama: true } } },
  });
  for (const p of semuaBarang) {
    await prisma.produkSatuan.upsert({
      where: { produkId_satuanId: { produkId: p.id, satuanId: pcs.id } },
      update: {},
      create: { produkId: p.id, satuanId: pcs.id, isi: 1 },
    });
    if (p.kategori.nama === "Oli") {
      await prisma.produkSatuan.upsert({
        where: { produkId_satuanId: { produkId: p.id, satuanId: karton.id } },
        update: {},
        create: { produkId: p.id, satuanId: karton.id, isi: 12 },
      });
    }
  }

  console.log("Seed selesai: 2 cabang, 3 akun uji, 3 satuan, 5 kategori, 10 produk contoh, hasil model contoh.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
