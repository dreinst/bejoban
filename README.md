# capstone-asah (BejoStock)

Aplikasi web kasir dan inventaris multi-cabang untuk Bejo Ban (Toko Utama Kota Batu dan Cabang Karanglo).
Capstone Program Asah 2026, tim A26-CS233.

Repo ini baru berisi project base: kerangka Next.js, tema dari Figma, skema database, dan halaman
placeholder per area fitur. Belum ada fitur yang jalan.

Stack: Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Prisma 7 dengan MySQL 8. Tanpa API AI eksternal.

## Setup dari nol

Butuh Node.js 20.9 atau lebih baru dan MySQL 8 (boleh pakai Docker bawaan repo).

```bash
git clone https://github.com/kimhan25/capstone-asah.git
cd capstone-asah
npm install
cp .env.example .env
```

Edit `.env`: isi `SEED_PASSWORD` dengan sandi pilihanmu untuk akun uji. `DATABASE_URL` bawaan cocok
dengan `docker-compose.yml`.

Nyalakan MySQL lokal (lewati kalau kamu memakai MySQL sendiri, tapi akunnya harus berhak membuat
database karena `prisma migrate dev` memakai database bayangan):

```bash
docker compose up -d mysql
```

Terapkan migration, isi data contoh, lalu jalankan:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Buka `http://localhost:3000` untuk beranda dan `http://localhost:3000/style` untuk panduan gaya.

Buka lewat `localhost`, bukan `127.0.0.1`: Next.js dev memblokir sumber daya dari origin lain, sehingga halaman tampil tetapi tombol tidak berfungsi.

Akun uji dari seed (sandi sama dengan `SEED_PASSWORD`): `owner.contoh`, `admin.batu.contoh`,
`admin.karanglo.contoh`. Semua data seed adalah contoh buatan, bukan data asli toko.

### Skrip npm

| Skrip | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run db:migrate` | `prisma migrate dev` (buat dan terapkan migration) |
| `npm run db:deploy` | `prisma migrate deploy` (terapkan saja, untuk server) |
| `npm run db:seed` | Isi data contoh |
| `npm run db:reset` | Hapus database, terapkan ulang migration, lalu seed |
| `npm run db:generate` | Generate klien Prisma (jalan otomatis sesudah `npm install`) |

## Alur kerja git

- Satu fitur satu branch: `fitur/<nama>`, misalnya `fitur/kasir-transaksi`.
- Gabung ke `main` lewat pull request. Minta satu anggota lain meninjau.
- Migration yang sudah di-merge ke `main` tidak boleh diedit. Perubahan skema berarti migration baru
  (`npm run db:migrate -- --name <nama>`), ter-commit bersama perubahan `schema.prisma`.
- Kalau dua branch sama-sama membuat migration, yang merge belakangan membuat ulang migration-nya di
  atas `main` terbaru.
- Jangan commit `.env`, sandi, atau data asli toko.
- Pesan commit dan dokumentasi berbahasa Indonesia.

## Struktur folder

```
prisma/               skema, migration, seed
src/app/              halaman (satu folder per area, lihat tabel di bawah)
src/components/ui/    komponen dasar: Button, Input, Card, Badge, Table
src/features/<area>/  kode fitur per area (komponen, aksi server, query)
src/lib/              db.ts (klien Prisma), area.ts (daftar area), cn.ts
docker/, docker-compose.yml   MySQL lokal
```

Tema ada di `src/app/globals.css` (token dari Figma, mode Light dan Dark lewat class `dark` di `<html>`).
Kalau menambah warna atau text style, ubah dulu di Figma lalu salin ke sana.

### Build dan tech stack: Andrew

Andrew memegang bagian build: tech stack, project base, struktur repo, database dan migration, serta tooling.
Tanggung jawabnya:

- Menjaga `prisma/schema.prisma` dan folder `prisma/migrations`.
- Menjaga konfigurasi Next.js (`next.config.ts`), Tailwind (token di `globals.css`), ESLint, dan TypeScript.
- Menjaga skrip npm, `docker-compose.yml`, `.env.example`, dan alur rilis ke `main`.
- Meninjau PR yang mengubah skema, migration, atau dependensi (`package.json`, `package-lock.json`).

Anggota lain yang butuh tabel, kolom, atau paket baru membuka PR berisi perubahan itu, dan Andrew yang meninjau
sebelum merge. Fitur biasa di area masing-masing tidak perlu menunggu tinjauan ini.

### Pembagian area dan pemilik

Bagian Andrew sudah ditetapkan. Bagian Aira dan Susanta adalah **USULAN** dari scope MVP di papan
FigJam dan section "Fitur Aira" di Figma, untuk disepakati tim.

| Area | Halaman | Folder kode | Use case | Pemilik |
|---|---|---|---|---|
| Masuk dan hak akses | `/masuk` | `features/auth` | UC-01, UC-12 (pengguna) | Andrew |
| Stok lintas cabang real-time | `/stok` | `features/stok` | UC-02 | Andrew |
| Dashboard forecasting dan restock | `/dashboard` | `features/forecasting` | UC-09, UC-11 | Andrew |
| Produk dan satuan | `/produk` | `features/produk` | UC-12 (master produk) | Aira (usulan) |
| Kategori | `/kategori` | `features/produk` | UC-12 (kategori) | Aira (usulan) |
| Barang masuk dan batch | `/barang-masuk` | `features/barang-masuk` | UC-05 | Aira (usulan) |
| Persetujuan harga dan diskon | `/harga` | `features/harga` | UC-06a, UC-06b | Aira (usulan) |
| Stok opname | `/opname` | `features/opname` | UC-08 | Aira (usulan) |
| Peringatan stok dan batas minimum | `/peringatan` | `features/peringatan` | UC-03, UC-07 | Aira (usulan) |
| Kasir dan transaksi | `/kasir` | `features/kasir` | UC-04, UC-14 (void) | Susanta (usulan) |
| Laporan dan rekap, impor data historis | `/laporan` | `features/laporan` | UC-10, UC-15 | Susanta (usulan) |
| Log aktivitas dan transfer stok | `/log` | `features/log` | pemantauan admin, UC-13 (opsional) | Susanta (usulan) |

Catatan usulan: bagian Aira mengikuti section "Fitur Aira" di Figma (produk dan satuan, barang masuk,
peringatan stok, persetujuan harga, opname). Section "Fitur Susanta" di Figma masih kosong, jadi
isinya mengikuti sisa scope MVP. Beban Aira terlihat lebih berat, silakan seimbangkan.

Halaman tiap area sekarang hanya placeholder. Ganti isinya saat fiturnya dikerjakan.

## Skema database

Skema ada di `prisma/schema.prisma` dengan 20 tabel dari ERD "Logical Database Draf 2" di Figma:
cabang, pengguna, kategori, produk, stok_cabang, barang_masuk, detail_barang_masuk, batch_stok,
buku_stok, transaksi, detail_transaksi, pengajuan_harga, riwayat_harga, peringatan_stok, stok_opname,
detail_opname, transfer_stok, rekomendasi_restock, log_aktivitas, kalender.

- Uang memakai `DECIMAL(12,0)` (rupiah tanpa sen), waktu disimpan UTC.
- Harga jual mengikuti batch (FIFO). Penjualan mengurangi `batch_stok.sisa` dari batch tertua, dan
  `stok_cabang.jumlah` harus sama dengan total sisa batch di cabang itu.
- Constraint `CHECK (sisa >= 0)` ditulis langsung di migration awal karena Prisma belum mendukung CHECK.
- `rekomendasi_restock` dan `kalender` baru kerangka. Kolom yang ditandai "menunggu DS dan AE" di
  `schema.prisma` bisa berubah setelah DS dan AE memutuskan fitur forecasting.
- Seed hanya berisi data contoh buatan (dua cabang, produk fiktif, tiga akun uji).

## Keputusan tim

- [26 Okt] Next.js fullstack, Tailwind, MySQL. Fitur dibagi rata ke tiga FS. Database lewat migration di GitHub.
- [4 Nov] Harga jual per batch tanggal masuk (FIFO): stok lama tetap harga lama, batch baru memakai harga baru. Ubah harga batch butuh persetujuan owner.
- [4 Nov] Diskon add-on per nota: transaksi tetap jalan, owner menerima notifikasi untuk ditinjau. Fitur forecasting ditetapkan DS dan AE sebelum FS mengunci struktur data.
- Tanpa API AI eksternal (arahan AMA 23 Okt). Model dilatih sendiri oleh tim.
- Peran: DS membersihkan dan menganalisis data, AE mengolah model.

Hal yang belum diputuskan dan perlu disepakati tim ada di bagian berikut.

## Perlu diputuskan tim

1. Diskon per item (papan Draf 2, diajukan dulu ke owner) atau per nota (Discord 4 Nov, transaksi jalan dulu lalu ditinjau). Skema sekarang mengikuti papan: diskon per item lewat `pengajuan_harga` tipe `diskon`.
2. Database: ERD di Figma ditulis untuk PostgreSQL (`timestamptz`, `jsonb`, `uuid`), sedangkan keputusan 26 Okt adalah MySQL. Repo ini memakai MySQL, jadi tipe disesuaikan.
3. Satuan produk (karton, lusin, pcs) ada di rancangan Aira tetapi belum ada di ERD. Perlu tabel satuan atau konversi sebelum fitur produk dikerjakan.
4. Realtime: Socket.IO butuh server yang berjalan terus, tidak cocok untuk Vercel serverless. Pilih VPS atau layanan realtime terkelola.
5. Granularitas, level, dan horizon prediksi, serta target akurasi final (menunggu DS dan AE). Struktur tabel `rekomendasi_restock` mungkin berubah.
6. Pembagian area Aira dan Susanta di atas.
7. Aturan yang belum tertulis: format nomor transaksi, pembulatan, efek void ke batch FIFO, batas nota manual susulan, dan apakah transfer stok perlu persetujuan owner.
