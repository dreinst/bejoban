# 1. Setup Awal (Andrew)

Commit: `4892393` Tambah project base BejoStock: Next.js, Prisma MySQL, tema Figma, kerangka area
Tanggal: 3 Desember 2026

BejoStock: kasir dan inventaris multi-cabang untuk Bejo Ban (Toko Utama Kota Batu dan Cabang Karanglo).
Capstone Asah 2026, tim A26-CS233.

**Status:** baru project base (kerangka, tema, skema database, halaman placeholder). Belum ada fitur yang jalan.

> **Catatan:** isi file ini adalah keadaan saat commit `4892393`. Progres sesudahnya (login, stok real-time,
> forecasting, yang di-merge ke `main` lewat PR #2) ada di `2-hak-akses-stok-forecasting.md`.
> Beberapa bagian di bawah sudah berubah, misalnya route halaman pindah ke `src/app/(aplikasi)/` dan
> forecasting pindah dari `/dashboard` ke `/forecasting`.

---

## 1. Yang sudah terinstal

### Dependencies
| Paket | Versi | Fungsi |
|---|---|---|
| next | 16.4.6 | Framework (App Router, `cacheComponents`, `partialPrefetching`, Turbopack) |
| react / react-dom | 19.3.0 | UI |
| @prisma/client + @prisma/adapter-mariadb | 7.10.1 | ORM dan koneksi MySQL |
| bcryptjs | 3.x | Hash sandi |
| @fontsource-variable/rubik, dm-sans | 5.3 | Font (Rubik untuk judul, DM Sans untuk isi) |

### DevDependencies
tailwindcss dan @tailwindcss/turbopack 4.3.3, prisma 7.10.1, typescript 5, eslint 9 + eslint-config-next,
tsx (menjalankan seed), dotenv, @types/*.

### Infrastruktur
- MySQL 8.0 lewat `docker-compose.yml` (container `asah-mysql`, utf8mb4).
- `docker/mysql-init.sql` memberi hak membuat database bayangan untuk `prisma migrate dev`.

### Belum terinstal (disebut di rencana)
Socket.IO (realtime), library validasi (Joi/Zod), library auth/sesi, shadcn/ui, Axios, framework testing.

### Skrip npm
| Skrip | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` / `start` | Build dan jalankan produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run db:generate` | Generate klien Prisma (otomatis sesudah `npm install`) |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` (server) |
| `npm run db:seed` | Isi data contoh |
| `npm run db:reset` | Hapus database, migrate ulang, seed |

---

## 2. Struktur folder

```
capstone-asah/
├── prisma/
│   ├── schema.prisma          # 20 tabel + 12 enum
│   ├── migrations/20261203024326_awal/   # migration awal (+ CHECK sisa >= 0)
│   └── seed.ts                # data contoh fiktif
├── src/
│   ├── app/                   # halaman, satu folder per area
│   │   ├── layout.tsx, page.tsx (beranda), globals.css (token tema)
│   │   ├── style/             # panduan gaya + ganti mode light/dark
│   │   └── masuk, stok, dashboard, produk, kategori, barang-masuk,
│   │       harga, opname, peringatan, kasir, laporan, log   # semua placeholder
│   ├── components/
│   │   ├── area-placeholder.tsx
│   │   └── ui/                # Button, Input, Card, Badge, Table
│   ├── features/<area>/       # masih kosong (.gitkeep)
│   ├── lib/
│   │   ├── db.ts              # klien Prisma singleton
│   │   ├── area.ts            # daftar area + pemilik (sumber tunggal)
│   │   └── cn.ts              # gabung className
│   └── generated/prisma/      # hasil generate (di-gitignore)
├── docker/, docker-compose.yml
└── .env.example, next.config.ts, prisma.config.ts, tsconfig.json (alias @/* -> src/*)
```

---

## 3. Area fitur dan pemilik (semua halaman masih placeholder)

| Area | Route | Folder `src/features/` | Use case | Pemilik |
|---|---|---|---|---|
| Masuk dan hak akses | `/masuk` | auth | UC-01, UC-12 | Andrew |
| Stok lintas cabang real-time | `/stok` | stok | UC-02 | Andrew |
| Dashboard forecasting dan restock | `/dashboard` | forecasting | UC-09, UC-11 | Andrew |
| Produk dan satuan | `/produk` | produk | UC-12 | Aira (usulan) |
| Kategori | `/kategori` | produk | UC-12 | Aira (usulan) |
| Barang masuk dan batch FIFO | `/barang-masuk` | barang-masuk | UC-05 | Aira (usulan) |
| Persetujuan harga dan diskon | `/harga` | harga | UC-06a/b | Aira (usulan) |
| Stok opname | `/opname` | opname | UC-08 | Aira (usulan) |
| Peringatan stok dan batas minimum | `/peringatan` | peringatan | UC-03, UC-07 | Aira (usulan) |
| Kasir dan transaksi | `/kasir` | kasir | UC-04, UC-14 | Susanta (usulan) |
| Laporan, rekap, impor historis | `/laporan` | laporan | UC-10, UC-15 | Susanta (usulan) |
| Log aktivitas dan transfer stok | `/log` | log | UC-13 (opsional) | Susanta (usulan) |

Halaman yang sudah berisi: `/` (beranda, kartu area) dan `/style` (panduan gaya).

---

## 4. Database (Prisma + MySQL)

20 tabel: cabang, pengguna, kategori, produk, stok_cabang, barang_masuk, detail_barang_masuk, batch_stok,
buku_stok, transfer_stok, transaksi, detail_transaksi, pengajuan_harga, riwayat_harga, peringatan_stok,
stok_opname, detail_opname, rekomendasi_restock, log_aktivitas, kalender.

Seed: 2 cabang, 5 kategori (termasuk "Jasa servis" tanpa stok), 6 produk fiktif, 3 akun uji
(`owner.contoh`, `admin.batu.contoh`, `admin.karanglo.contoh`, sandi dari `SEED_PASSWORD` di `.env`).

---

## 5. Aturan proyek

### Git dan alur kerja
- Satu fitur satu branch: `fitur/<nama>`. Merge ke `main` lewat PR, ditinjau satu anggota lain.
- Migration yang sudah di-merge **tidak boleh diedit**. Perubahan skema = migration baru
  (`npm run db:migrate -- --name <nama>`), di-commit bersama `schema.prisma`.
- Kalau dua branch sama-sama membuat migration, yang merge belakangan membuat ulang di atas `main` terbaru.
- Perubahan skema, migration, atau dependensi ditinjau Andrew.
- Jangan commit `.env`, sandi, atau data asli toko.
- Pesan commit dan dokumentasi berbahasa Indonesia.

### Kode
- Model PascalCase, field camelCase di kode; tabel dan kolom snake_case di MySQL (`@@map`/`@map`).
- Penamaan identifier/prop berbahasa Indonesia (`varian`, `ukuran`, `nada`, `pemilik`).
- Kode fitur di `src/features/<area>`; halaman di `src/app/<route>` memanggilnya.
- Daftar area diubah hanya di `src/lib/area.ts`.

### Desain
- Token tema di `src/app/globals.css`, disalin dari Figma. Ubah di Figma dulu, baru salin.
- Mode dark lewat class `dark` di `<html>`.
- Pakai text style bawaan: `text-style-h1`, `text-style-body-m`, `text-style-angka-kpi`, dll.

### Bisnis
- Uang `DECIMAL(12,0)` (rupiah tanpa sen), waktu disimpan UTC.
- Harga jual per batch (FIFO): penjualan mengurangi `sisa` batch tertua.
  `stok_cabang.jumlah` harus sama dengan total sisa batch di cabang itu.
- Ubah harga batch butuh persetujuan owner; selama menunggu, harga lama berlaku.
- Opname: DRAFT -> SUBMITTED -> FINALIZED. Stok dikoreksi saat owner finalisasi.
- Tanpa API AI eksternal.

### Catatan dev
Buka lewat `localhost:3000`, bukan `127.0.0.1` (tombol tidak jalan karena origin berbeda).

---

## 6. Yang perlu diperhatikan

1. Stack di `docs/fitur_aira/Fitur.md` (Express.js, PostgreSQL Neon, shadcn/ui, Joi, Axios) **berbeda**
   dari repo (Next.js fullstack, MySQL, UI sendiri). Yang berlaku: keputusan tim 26 Okt, yaitu isi repo.
2. Menunggu keputusan tim: diskon per item vs per nota, tabel satuan produk (belum ada di skema),
   realtime (Socket.IO di VPS vs layanan terkelola), pembagian area Aira dan Susanta, format nomor
   transaksi, efek void ke batch FIFO.
