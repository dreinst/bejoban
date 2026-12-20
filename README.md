# capstone-asah (BejoStock)

Aplikasi web kasir dan inventaris multi-cabang untuk Bejo Ban (Toko Utama Kota Batu dan Cabang Karanglo).
Capstone Program Asah 2026, tim A26-CS233.

Yang sudah jalan: masuk dan hak akses per peran, stok lintas cabang real-time dengan rincian batch FIFO,
kasir penjualan barang dan jasa, dan halaman forecasting dan restock untuk owner. Angkanya masih data contoh
sampai layanan AI di `ai/` dijalankan di server. Kasir mencari barang per cabang dan jasa, menghitung keranjang,
menyimpan nota, dan mengurangi stok barang secara FIFO. Riwayat dan detail nota ada di `/kasir/transaksi`; admin hanya melihat
transaksi cabangnya, owner semua cabang. Harga jasa memakai harga acuan master dan tidak mengurangi stok.
Kasir mendukung diskon per nota (persentase atau nominal rupiah) dengan alasan, serta void seluruh nota yang
mengembalikan stok ke batch asal. Keduanya dicatat ke antrean tinjauan owner. Riwayat menyediakan ekspor CSV
dengan filter tanggal WIB, cabang, dan status. Nota manual/susulan menyimpan referensi asli, waktu penjualan,
alasan, serta waktu pencatatan, lalu mengurangi stok dan masuk tinjauan owner.
Nota susulan dibatasi maksimal 30 hari ke belakang dari waktu pencatatan dan tidak boleh di masa depan.
Batas diterapkan pada form dan API. Kunci transaksi kasir tetap dapat dibuat lewat Web Crypto saat aplikasi
dibuka melalui HTTP/IP lokal yang tidak menyediakan `crypto.randomUUID()`.
Halaman nota tidak ditemukan memakai pesan Indonesia yang sama untuk nota tidak ada dan nota di luar
akses cabang. Void memuat batch aktif dan batch asal nota, tanpa ikut memuat semua batch historis kosong.
Status seluruh catatan audit PR #13 ada di `resume_progress/susanta/9-nota-404-void-batch.md`.
Owner dapat membuka `/laporan` untuk rekap penjualan harian/bulanan dan mutasi barang masuk-keluar,
dengan filter tanggal WIB dan cabang. Total penjualan berasal dari nota selesai setelah diskon; nota void
dikecualikan. Mutasi mengikuti waktu buku stok, sedangkan nota susulan mengikuti waktu penjualan asli.
Rincian dan batas laporan ada di `resume_progress/susanta/5-laporan-rekap.md`.
Owner juga dapat membuka `/log` untuk melihat aktivitas yang sudah dicatat sistem, dengan filter tanggal
WIB, pengguna dan jenis aktivitas, serta rincian perubahan. Catatan penggunaan dan batasnya ada di
`resume_progress/susanta/6-log-aktivitas.md`.
Hasil pemeriksaan integrasi, konfigurasi transaksi stok, dan checklist review ada di
`resume_progress/susanta/7-integrasi-review.md`.
Perubahan masih berada di branch fitur; perlu review tim sebelum merge dan rilis.

Setelah mengambil perubahan nota susulan, jalankan `npm run db:generate` dan `npm run db:deploy` sebelum
menjalankan aplikasi. Migrasi `20261214150000_nota_susulan` menambah metadata dan indeks unik nomor manual
per cabang tanpa menghapus data lama. Rincian format CSV dan batas nota susulan ada di
`resume_progress/susanta/4-ekspor-susulan.md`.

Stack: Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Prisma 7 dengan MySQL 8. Layanan AI di `ai/`
(Python, FastAPI): model prediksi dilatih sendiri oleh tim, penjelasan restock ditulis Gemini API dengan cadangan templat.
Penjelasan lengkapnya ada di bagian [Layanan AI](#layanan-ai-prediksi-dan-restock), dan modelnya ada di
[folder model di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).

## Setup dari nol

Butuh Node.js 20.9 atau lebih baru dan MySQL 8 (boleh pakai Docker bawaan repo).

```bash
git clone https://github.com/kimhan25/capstone-asah.git
cd capstone-asah
npm install
cp .env.example .env
```

Edit `.env`: isi `SEED_PASSWORD` dengan sandi pilihanmu untuk akun uji, dan `SESSION_SECRET` dengan
string acak minimal 32 karakter (perintah pembuatnya ada di `.env.example`). `DATABASE_URL` bawaan cocok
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

Untuk [menguji prediksi](#memperbarui-prediksi-lewat-layanan-ai), jalankan tiruan di terminal lain
dengan `npx tsx scripts/layanan-ai-tiruan.ts`. Tiruan memakai port `AI_TIRUAN_PORT` (bawaan 8021).

Buka `http://localhost:3000/masuk` untuk masuk dan `http://localhost:3000/style` untuk panduan gaya.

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
| `npm test` | Tes unit (hak akses, FIFO, batas percobaan masuk, hitungan forecasting, penjaga halaman) |
| `npm run simulasi:stok` | Ubah stok contoh dari terminal untuk mencoba tampilan real-time (lihat di bawah) |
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
prisma/               skema, migration, seed (seed-contoh-andrew.ts: stok dan forecasting contoh)
src/proxy.ts          penjaga lapis pertama: cek cookie sesi dan peran sebelum halaman dirender
src/app/(aplikasi)/   halaman yang butuh login, memakai kerangka sidebar (satu folder per area)
src/app/masuk/        halaman masuk
src/app/api/          SSE stok, rincian produk, ekspor CSV forecasting
src/components/ui/    komponen dasar: Button, Input, Card, Badge, Table
src/features/<area>/  kode fitur per area (komponen, aksi server, query)
src/lib/              db.ts (klien Prisma), area.ts (daftar area), format.ts (rupiah, tanggal WIB), cn.ts
tests/                tes node:test (npm test)
scripts/              simulasi-stok.ts
docker/, docker-compose.yml   MySQL lokal
ai/                   layanan AI (FastAPI, Python): prediksi mingguan dan rekomendasi restock, lihat bagian Layanan AI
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
| Forecasting dan restock | `/forecasting` | `features/forecasting` | UC-11 | Andrew |
| Layanan AI (model prediksi dan restock) | – | `ai/` | UC-11 | Bintang (AE) |
| Dashboard owner | `/dashboard` | `features/dashboard` | UC-09 | Susanta (FS), Hanidura (DS) |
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

Untuk halaman yang masih placeholder, ganti isi `AreaPlaceholder`, tetapi biarkan pembungkus `<Dijaga jalur="...">`.

## Memakai bagian Andrew dari fitur lain

**Hak akses.** Daftar halaman dan peran yang boleh membukanya ada di `src/features/auth/peran.ts`
(`daftarHalaman`). Halaman baru wajib ditambahkan di sana dan dibungkus `<Dijaga jalur="/alamat">`
(`tests/halaman-dijaga.test.ts` gagal kalau lupa). Proxy menolak lebih dulu dari token, lalu `Dijaga`
memeriksa ulang ke database. Server action wajib memeriksa sendiri. `wajibAksi` melempar `GalatAkses`
dan mencatat `aksi_ditolak` di log kalau tidak boleh, lalu mengembalikan sesi kalau boleh:

```ts
const sesi = await wajibAksi((s) => bolehUbahStokCabang(s, cabangId), "Mengubah stok cabang lain");
```

**Nama pengguna.** Tabel `pengguna` punya kolom `nama` (boleh kosong untuk akun lama). Untuk menampilkan
orang di UI, pilih `nama` dan `username` lalu pakai `namaTampil(pengguna)` dari `src/features/auth/peran.ts`,
yang jatuh ke username kalau nama kosong. Data audit dan detail log tetap menyimpan id dan username.
Akun dikelola owner di `/pengguna`; semua peran mengganti sandinya sendiri di `/akun`.

**Mengubah stok.** Semua perubahan stok (kasir, barang masuk, opname, transfer) lewat
`src/features/stok/mutasi.ts` di dalam `jalankanMutasi` (`src/features/stok/jalankan.ts`):

```ts
await jalankanMutasi((tx) =>
  kurangiStokFifo(tx, sesi, { produkId, cabangId, jumlah: 2, tipe: "jual", refId: nomorNota }),
);
```

`kurangiStokFifo` mengunci baris stok, memotong batch tertua lebih dulu, menulis `buku_stok` per batch,
mengembalikan potongan per batch beserta harganya (dipakai untuk `detail_transaksi`), dan menolak admin
yang mengubah cabang lain. `tambahStokBatch` dipakai barang masuk. Jangan menulis `stok_cabang` atau
`batch_stok` langsung, karena layar real-time membaca `buku_stok`.

**Real-time.** Server-Sent Events di `/api/stok/siaran`. Pemantau membaca baris `buku_stok` baru setiap
300 ms selama ada layar terbuka, jadi perubahan dari proses mana pun ikut tersiar. Di komponen klien
pakai `useSiaranStok` dan `useKoneksiStok` dari `src/features/stok/realtime.tsx`. Butuh server yang
hidup terus (`next start` di VPS), tidak cocok untuk serverless.

**Mencoba real-time sebelum kasir jadi.** Buka `/stok` di dua tab, lalu dari terminal:

```bash
npm run simulasi:stok -- --sebagai admin.karanglo.contoh --kode BAN-002 --jual 2
npm run simulasi:stok -- --sebagai owner.contoh --kode BAN-001 --cabang 2 --masuk 5
npm run simulasi:stok -- --sebagai admin.karanglo.contoh --kode BAN-001 --cabang 1 --jual 1   # ditolak
```

**Forecasting.** Halaman membaca tiga tabel yang diisi back-end dari jawaban layanan AI. Tabel itu meliputi `model_forecast` (versi, akurasi),
`prediksi_mingguan` (aktual dan prediksi per produk, cabang, dan minggu, dengan rentang 80 persen), dan
`rekomendasi_restock` (saran pesan per cabang beserta dasar hitungnya). Kalau `model_forecast` kosong,
halaman menampilkan keadaan "Model prediksi belum siap". Seed mengisi ketiganya dengan DATA CONTOH
(model `contoh-seed`, ditandai `contoh = true`) supaya tampilan bisa dicoba. Kolom `penjelasan_ai` berisi
penjelasan singkat dari layanan AI: kalimat Gemini, atau templat kalau Gemini tidak tersedia. Halaman
menampilkannya di kotak "Penjelasan AI" dengan label "Dibuat otomatis oleh AI".

**Tes database.** `npm test` melewati tes MySQL kecuali `DATABASE_URL_UJI` diisi database uji yang
sudah di-migrate dan di-seed (jangan database produksi). Tes itu mencoba dua penjualan bersamaan dan
penolakan lintas cabang.

Tes `*-db.test.ts` membuat dan menghapus data, jadi pakai database terpisah, bukan `asah` yang dipakai
`npm run dev`. Cara membuatnya di container `asah-mysql` yang sama (sekali saja):

```bash
docker exec asah-mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS asah_uji CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL PRIVILEGES ON asah_uji.* TO \"$MYSQL_USER\"@\"%\";"'
DATABASE_URL="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji" npx prisma migrate deploy
DATABASE_URL="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji" npx prisma db seed
```

Lalu tambahkan `DATABASE_URL_UJI="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji"` ke `.env` dan jalankan
semua tes berurutan. `DATABASE_URL` ikut diarahkan ke database uji supaya tidak ada modul yang menulis ke `asah`:

```bash
set -a && . ./.env && set +a && export DATABASE_URL="$DATABASE_URL_UJI" && \
  node --import tsx --test --test-concurrency=1 tests/*.test.ts
```

Setelah menarik migration baru dari `main`, jalankan lagi `prisma migrate deploy` ke `asah_uji` supaya
strukturnya tidak tertinggal. Sesuaikan sandi dan port bila `.env` kamu berbeda dari bawaan `docker-compose.yml`.

### Cara kerja pencatatan galat HTTP

Jalankan `npm run db:generate` dan `npm run db:deploy` sebelum menjalankan aplikasi.
Migrasi `20261220113000_galat_http` mengizinkan `log_aktivitas.pengguna_id` kosong dan
menambah indeks pada `aksi` dan `waktu`. Akun dan riwayat lama tetap utuh.

Rute API v1 memakai `tanganiRute`. Rute stok dan forecasting yang memiliki format respons
sendiri memakai `pantauRute`. Keduanya mencatat respons awal berstatus 400 ke atas,
termasuk galat saat membuka API log. Pencatat menulis langsung ke MySQL dengan aksi
`galat_http` dan entitas `http`. Pencatatan yang gagal atau melebihi waktu tunggu 500 ms
tidak mengubah respons. Galat yang dibuat oleh proksi atau kerangka kerja sebelum rute
dijalankan dan putusnya aliran stok setelah respons 200 berada di luar pencatatan ini.

Galat dengan pengguna, metode, jalur dan status yang sama selama 60 detik sejak kejadian
pertama menambah `jumlah` pada catatan pertama. Pengguna anonim dibedakan lewat sidik IP
di memori. Atur proksi tepercaya agar menimpa `X-Forwarded-For` atau `X-Real-IP`.
Jika IP tidak tersedia, permintaan anonim dikelompokkan bersama. Setiap proses menyimpan
hingga 4.096 kelompok. Proses lain, pemuatan ulang server atau penggusuran kelompok
terlama dapat menghasilkan baris terpisah.

Rincian menyimpan ID permintaan pertama, jalur dengan ID diganti `:id`, pesan aman hingga
200 karakter, serta cabang dari sesi jika ada. Pencatat tidak menyalin isi permintaan,
kueri, header, cookie, rincian validasi, alamat IP atau respons mentah layanan hulu.

### Menelusuri galat HTTP di log aktivitas

Sebagai Owner, buka `/log`, pilih **Galat HTTP** pada kolom **Aktivitas**, lalu tekan
**Tampilkan aktivitas**. Untuk mempersempit hasil, isi **Status HTTP** dengan `4xx`, `5xx`
atau satu kode seperti `502`. Kolom **Jalur HTTP** menerima sebagian jalur, misalnya
`forecasting` atau `transaksi/:id`. Gunakan `:id` untuk nomor yang sudah dinormalkan.
Mengisi status atau jalur saat memilih **Semua aktivitas** juga membatasi hasil ke galat HTTP.

Lencana kuning menandai 4xx dan merah menandai 5xx. Angka di samping lencana menunjukkan
berapa kali galat terjadi dalam satu catatan. Jumlah hasil pencarian menghitung catatan.
Kolom **Data terkait** memuat metode, jalur, serta layanan hulu dan durasi jika tersedia.
**Tidak login** berarti catatan tidak terhubung ke akun. Buka **Lihat rincian** untuk
membaca pesan dan ID permintaan. **Atur ulang** mengembalikan filter ke bulan berjalan.

API Owner menerima filter yang sama, misalnya
`GET /api/v1/log?dari=2026-12-01&sampai=2026-12-20&aksi=galat_http&status=5xx&jalur=forecasting`.
Setiap baris memuat `rincian` dan `galatHttp` (objek untuk galat HTTP yang valid, selain itu
`null`). Nilai `pengguna` dapat berupa `null`.

### Memperbarui prediksi lewat layanan AI

Ikuti [kontrak usulan v1](KONTRAK-API-AI.md). Back-end mengambil data dari MySQL, memanggil layanan,
memeriksa jawaban dengan Joi, lalu menyimpan hasil dalam satu transaksi. Halaman dan ekspor CSV
tetap membaca hasil terakhir di database saat layanan tidak tersedia.

**Uji lokal FS** memakai tiruan dengan rata-rata bergerak empat minggu, rentang sederhana dan
metrik contoh. Layanan asli ada di folder `ai/` (model Poisson musiman, FastAPI, `Dockerfile` di port 8000).
Kolom `penjelasan` tiap rekomendasi ditulis Gemini API kalau container `asah-ai` diberi env `GEMINI_API_KEY`.
Kalau Gemini lambat atau kuotanya habis, layanan tetap menjawab dengan penjelasan templat dan menyebut
alasannya di `peringatan`. Cara menjalankan, perbandingan model, dan hasil uji ada di [Layanan AI](#layanan-ai-prediksi-dan-restock).

1. Setelah setup, gunakan MySQL lokal khusus uji yang sudah diisi seed. Isi `AI_URL=http://127.0.0.1:8021`
   di `.env`. Buat dua nilai acak berbeda untuk `AI_API_KEY` dan `JADWAL_KUNCI` dengan cara yang sama
   seperti `SESSION_SECRET`. Tiruan membaca `.env` dan memeriksa header `X-Api-Key`.
2. Di terminal pertama jalankan `npx tsx scripts/layanan-ai-tiruan.ts`. Di terminal kedua jalankan
   `npm run dev -- --port 3621`. Masuk sebagai `owner.contoh` di `http://localhost:3621/forecasting`,
   lalu tekan **Perbarui prediksi**. Versi berubah dari `contoh-seed` ke `tiruan-fs-v1`.
3. Hentikan tiruan untuk mencoba galat koneksi. Untuk menguji jawaban tidak lengkap, jalankan
   `AI_TIRUAN_GALAT=rusak npx tsx scripts/layanan-ai-tiruan.ts`. Nilai lain yang tersedia adalah
   `401`, `422`, dan `500`. Jalankan lagi tanpa variabel itu untuk kembali normal.
4. Jalankan `DATABASE_URL_UJI="mysql://asah:asah_lokal@127.0.0.1:3326/asah" npm test` bila MySQL
   uji ada di port 3326. Sesuaikan URL dengan database uji lokal. Skrip tes tidak membaca `.env`.

Jika port 8021 dipakai sistem, isi `AI_TIRUAN_PORT=18021` dan `AI_URL=http://127.0.0.1:18021`
di `.env`, lalu jalankan ulang tiruan dan aplikasi. Tiruan bisa berjalan langsung tanpa container.
Untuk menguji jawaban dengan kolom tambahan, jalankan `AI_TIRUAN_TAMBAHAN=1 npx tsx scripts/layanan-ai-tiruan.ts`.
Untuk layanan AE di jaringan internal gunakan `AI_URL=http://asah-ai:8000`.

Untuk mencoba layanan asli di lokal, jalankan `uv sync` lalu
`AI_API_KEY=<nilai AI_API_KEY di .env> uv run uvicorn --factory asah_ai.api:buat_app --port 8000` di folder `ai/`,
lalu isi `AI_URL=http://127.0.0.1:8000` di `.env`. Butuh [uv](https://docs.astral.sh/uv/) dan Python 3.12 atau 3.13.
Tambahkan `GEMINI_API_KEY=<kunci dari Google AI Studio>` di depan perintah itu untuk mencoba penjelasan Gemini.
Kunci Gemini hanya untuk container `asah-ai`, bukan untuk `.env` aplikasi Next.js, dan tidak boleh masuk GitHub.

Riwayat mencakup 52 minggu penuh sebelum Senin berjalan WIB. Penjualan contoh seed hanya mengubah
stok. Tanpa nota selesai pada rentang itu, angka aktual dan prediksi tiruan bernilai nol.
Lama pengiriman memakai rata-rata hari dari pesan sampai terima per produk dan cabang. Bila datanya
kosong, tiruan memakai lima hari untuk ban dan velg atau tiga hari untuk produk lain.

**Jadwal mingguan** memakai `POST /api/forecasting/perbarui` dengan header `X-Jadwal-Kunci`.
Contoh crontab untuk mesin dengan zona waktu Asia/Jakarta dan aplikasi lokal di port 3621
berikut berjalan setiap Senin pukul 02.00 WIB. Siapkan berkas `/etc/bejostock/jadwal.header`
milik pengguna cron dengan izin `600` (`chmod 600 /etc/bejostock/jadwal.header`). Isi satu baris
`X-Jadwal-Kunci: nilai-rahasia` dan ganti `nilai-rahasia` dengan nilai `JADWAL_KUNCI` aplikasi.
Simpan berkas di luar repositori. Dengan `-H @berkas`, kunci tidak muncul di argumen proses curl.

```cron
0 2 * * 1 curl -fsS -X POST -H @/etc/bejostock/jadwal.header http://localhost:3621/api/forecasting/perbarui
```

Untuk mesin berzona UTC, gunakan `0 19 * * 0` (Minggu pukul 19.00 UTC). Kunci salah atau kosong
menghasilkan 401. Jika owner atau jadwal lain sedang memperbarui, permintaan kedua mendapat 409.

Pembaruan lewat tombol tercatat di `log_aktivitas` dengan ID owner. Untuk tiap pemicu jadwal
yang lolos pemeriksaan kunci, aplikasi mencetak satu baris JSON ke stdout berisi `pemicu`,
`status`, `versi`, `jumlahKodeDilewati` dan `durasiMs`. Jadwal tidak membuat akun pengguna.
Galat jadwal masuk ke log aktivitas dengan jalur `POST /api/forecasting/perbarui`.
Saat Owner menekan **Perbarui prediksi**, kegagalan layanan hulu juga tercatat pada
`POST /forecasting` dengan ID Owner. Status di log untuk tombol ini mengikuti hasil
panggilan layanan, walaupun pengiriman hasil aksi server ke peramban berhasil.

Koneksi gagal, penolakan data atau kunci, dan jawaban yang tidak sesuai kontrak
menghasilkan 502. Batas waktu 120 detik per panggilan menghasilkan 504. Log memuat
`hulu` bernilai `layanan-ai` dan `durasiMs` untuk rangkaian panggilan layanan tanpa
waktu akses basis data. Konfigurasi lokal yang belum lengkap tetap menghasilkan 503.

Pembaruan versi yang sama mengganti prediksi mingguan dan menambah rekomendasi berstatus `baru`.
Rekomendasi sebelumnya beserta status pilihan owner tetap tersimpan. Halaman dan ekspor CSV
hanya menampilkan rekomendasi dengan waktu `dibuat` terbaru untuk model yang dipilih.

## Layanan AI: prediksi dan restock

Layanan ini memprediksi penjualan mingguan setiap ban di setiap cabang Bejo Ban, lalu menyarankan berapa banyak
dan kapan harus memesan ulang. Setiap rekomendasi diberi penjelasan singkat berbahasa Indonesia yang ditulis
AI generatif (Gemini API), dengan templat teks sebagai cadangan. Back-end aplikasi BejoStock memanggilnya lewat
REST API (FastAPI) sesuai [`KONTRAK-API-AI.md`](KONTRAK-API-AI.md). Kodenya ada di folder `ai/`, dan semua jalur
berkas di bagian ini (`asah_ai/`, `laporan/`, `contoh/`) relatif terhadap folder itu.

**Model di Google Drive:** [folder model tim A26-CS233](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m). Isinya model yang dipakai aplikasi
(Poisson musiman, beserta notebook Colab yang bisa langsung dijalankan) dan model pembanding dari anggota tim DS.

**Daftar isi bagian ini**

1. [Pemenuhan checklist Gen AI](#pemenuhan-checklist-gen-ai)
2. [Masalah yang diselesaikan](#masalah-yang-diselesaikan)
3. [Data](#data)
4. [Preprocessing](#preprocessing)
5. [Model: Poisson musiman](#model-poisson-musiman)
6. [Perbandingan model](#perbandingan-model), termasuk [model anggota tim DS](#perbandingan-dengan-model-anggota-tim-ds) dan [model tim DS untuk side quest DS](#model-tim-data-science-untuk-side-quest-ds)
7. [Pengujian pada data yang disisihkan](#pengujian-pada-data-yang-disisihkan)
8. [Penyetelan dan pengaruhnya](#penyetelan-dan-pengaruhnya)
9. [Keseimbangan data](#keseimbangan-data)
10. [Rekomendasi restock](#rekomendasi-restock)
11. [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif)
12. [Integrasi dengan aplikasi BejoStock](#integrasi-dengan-aplikasi-bejostock)
13. [REST API](#rest-api)
14. [Menjalankan](#menjalankan)
15. [Batasan](#batasan)
16. [Library dan sumber](#library-dan-sumber)
17. [Struktur folder `ai/`](#struktur-folder-ai)

### Pemenuhan checklist Gen AI

Setiap butir checklist Gen AI (AE) dan bagian README yang menjawabnya, mengikuti kelompok di checklist.

**Main quest**

| Butir | Status | Bagian README |
|---|---|---|
| Menjelaskan permasalahan yang diselesaikan model | Selesai | [Masalah yang diselesaikan](#masalah-yang-diselesaikan) |
| Membangun model AI yang disesuaikan dengan data dari tim Data Science | Selesai | [Data](#data), [Model: Poisson musiman](#model-poisson-musiman) |
| Menerapkan tahapan preprocessing sebelum data dipakai model | Selesai | [Preprocessing](#preprocessing) |
| Mencantumkan sumber setiap data, dataset, dan library | Selesai | [Data](#data), [Library dan sumber](#library-dan-sumber) |
| Mengunggah model ke Google Drive dan mencantumkan tautannya di README (bisa dilihat dan diunduh akun capstone) | Selesai | [Folder model di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m) |
| Membangun fitur tambahan AI generatif dengan API model proprietary | Selesai (Gemini API) | [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif) |
| Membandingkan minimal 2 model dengan metrik sama, tabel, dan alasan pemilihan | Selesai | [Perbandingan model](#perbandingan-model) |
| REST API FastAPI bersama FS yang bisa diakses back-end secara online | Kode selesai dan diuji bersama aplikasi; online setelah container `asah-ai` dijalankan di server tim | [REST API](#rest-api), [Integrasi dengan aplikasi BejoStock](#integrasi-dengan-aplikasi-bejostock) |

**Side quest: Pengembangan Model AI**

| Butir | Status | Bagian README |
|---|---|---|
| Memeriksa keseimbangan data antarkelas dan menanganinya jika tidak seimbang | Selesai | [Keseimbangan data](#keseimbangan-data) |
| Teknik peningkatan kinerja (augmentasi atau penyetelan hyperparameter) dan pengaruhnya | Selesai | [Penyetelan dan pengaruhnya](#penyetelan-dan-pengaruhnya) |
| Menguji model dengan data uji yang disisihkan dan metrik yang sesuai | Selesai | [Pengujian pada data yang disisihkan](#pengujian-pada-data-yang-disisihkan) |
| Melatih model tambahan, misalnya klasifikasi sentimen ulasan | Tidak dikerjakan | Toko tidak mengumpulkan ulasan pelanggan, jadi tidak ada data untuk melatihnya |

**Side quest: Fitur AI Generatif dan Model Pendukung**

| Butir | Status | Bagian README |
|---|---|---|
| Menyusun prompt terstruktur (templat, few-shot) agar hasil konsisten dengan gaya bahasa usaha | Selesai | [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif) |
| Sistem RAG, klasifikasi intent, dan chatbot yang menolak pertanyaan di luar konteks (diuji 10 pertanyaan) | Tidak dikerjakan | BejoStock adalah aplikasi stok dan kasir tanpa fitur chatbot. Gemini hanya menerima fakta angka dari layanan, bukan pertanyaan bebas dari pengguna |

**Side quest: Penyajian dan Integrasi Model**

| Butir | Status | Bagian README |
|---|---|---|
| Menyepakati kontrak API dengan FS sebelum pengembangan | Selesai | [REST API](#rest-api) |
| Menangani input tidak valid dan kegagalan layanan AI, termasuk API generatif lambat atau kuota habis, dengan pesan yang jelas | Selesai | [Preprocessing](#preprocessing), [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif), [Integrasi dengan aplikasi BejoStock](#integrasi-dengan-aplikasi-bejostock) |
| Menyediakan dokumentasi API yang bisa dicoba (Swagger/OpenAPI) | Selesai | [REST API](#rest-api) |
| Integrasi ke Telegram atau WhatsApp | Tidak dikerjakan | Hasil dipakai pemilik dan staf di aplikasi web BejoStock |

### Masalah yang diselesaikan

Bejo Ban adalah toko ban dengan dua cabang: Toko Utama Kota Batu (`BTU`) dan Karanglo (`KRG`). Toko ini menjual
333 jenis ban. Selama ini pemilik memutuskan kapan dan berapa banyak memesan berdasarkan perkiraan sendiri.
Akibatnya ada dua kerugian sekaligus:

- **Ban laris kehabisan.** Pembeli yang datang lalu pergi ke toko lain. Saat data diambil, 240 dari 666
  pasangan ban dan cabang stoknya nol.
- **Ban jarang laku menumpuk.** Modal tertahan di gudang. Hampir separuh pasangan ban dan cabang laku kurang
  dari satu kali per dua minggu.

Model ini menjawab dua pertanyaan pemilik untuk setiap ban di setiap cabang:

1. Berapa banyak yang akan laku setiap minggu selama 12 minggu ke depan, beserta rentang wajarnya?
2. Berapa yang perlu dipesan, dan paling lambat kapan, supaya stok tidak habis sebelum kiriman datang?

Pengguna akhirnya adalah pemilik dan staf toko. Mereka melihat hasilnya di aplikasi BejoStock, dan setiap
rekomendasi disertai penjelasan singkat dalam bahasa sehari-hari. Penjelasan ini ditulis oleh AI generatif dari
angka model, supaya pemilik yang tidak terbiasa dengan istilah stok tetap paham alasan sebuah saran.

### Data

**Sumber:** data latih adalah **data semi-sintetis** dari tim Data Science capstone A26-CS233. Produk dan jumlah
terjualnya berasal dari laporan penjualan asli Bejo Ban (`raw-data/` di repo DS). Yang dibuat tim DS hanya
**tanggal** (penjualan disebar ke minggu-minggu, termasuk pola musim hujan November–Maret) dan **kode cabang**
(BTU atau KRG), supaya bentuknya sesuai kontrak API. Berkasnya ada di `data-clean/` repo DS
`muchammadwr/capstone-project-bejoban` dan tidak disalin ke repo ini, karena berasal dari data penjualan toko. Saat aplikasi berjalan, back-end mengirim data
sungguhan dengan bentuk yang sama lewat `POST /v1/prediksi`.

| Berkas | Isi | Ukuran |
|---|---|---|
| `produk_master_ban.csv` | kode, kategori, merek, ukuran | 333 produk, semuanya kategori Ban. 10 produk tanpa merek. |
| `riwayat_mingguan_ban.csv` | minggu (Senin), produk, cabang, jumlah terjual | 34.632 baris: 666 pasangan × 52 minggu, tanpa minggu bolong |
| `stok_ban.csv` | stok sekarang, batas minimum dari pemilik, lead time | 666 baris. 35 lead time kosong. |
| `contoh_request_prediksi.json` | isi CSV di atas dalam format permintaan API | 4,3 MB |

Ciri data yang menentukan pilihan model:

| Ciri | Nilai |
|---|---|
| Periode | 15 Des 2025 sampai 7 Des 2026 (52 minggu) |
| Minggu tanpa penjualan | 47,6% dari semua baris |
| Pasangan yang laku ≥ 2 per minggu | 162 dari 666 |
| Pasangan yang laku < 0,5 per minggu | 290 dari 666 |
| Porsi penjualan per cabang | BTU 69,8%, KRG 30,2% |
| Musim ramai Nov–Mar | 1.412 pcs per minggu, dibanding 1.124 di luar musim (×1,26) |
| Ragam dibagi rata-rata per deret (median) | 0,98 |

Ragam yang hampir sama dengan rata-rata berarti penjualan mingguan tiap ban hampir seacak sebaran Poisson.
Penjualan minggu ini hampir tidak memberi petunjuk untuk minggu depan, kecuali lewat laju rata-ratanya dan musim.

### Preprocessing

Semua langkah ini berjalan di layanan setiap kali ada permintaan (`asah_ai/layanan.py`), jadi data dari
back-end diperlakukan sama dengan data saat pengujian.

1. **Validasi format.** Tipe data, tanggal, jumlah tidak negatif, horizon 1–26 minggu, teks paling panjang 200
   karakter, dan batas jumlah baris sebagai pengaman memori (20.000 produk, 40.000 stok, 2 juta baris riwayat).
   Kalau salah, jawabannya `400 format_salah` dan pesannya menyebut kolom mana yang salah.
   Dua hal sengaja **tidak** ditolak, supaya satu data salah tidak menggagalkan prediksi seluruh toko:
   - lead time lebih dari 180 hari dipangkas menjadi 180 hari, dengan peringatan;
   - riwayat yang lebih tua dari 156 minggu diabaikan, dengan peringatan.
2. **Validasi isi.** Kalau ada masalah berikut, jawabannya `422`:
   - pasangan stok ganda (`stok_ganda`)
   - minggu ganda di riwayat (`riwayat_ganda`)
   - tanggal bukan hari Senin (`bukan_senin`)
   - tidak ada riwayat yang bisa dipakai (`riwayat_kosong`)
   - tidak ada stok yang bisa diproses (`stok_kosong`)
3. **Membuang minggu yang belum selesai.** Riwayat pada atau sesudah `minggu_mulai` tidak dipakai, dan
   jawabannya memuat peringatan.
4. **Melewati produk yang tidak dikenal.** Produk yang tidak ada di daftar produk dilewati, dengan peringatan.
5. **Menyusun matriks pasangan × minggu.** Minggu tanpa baris dianggap *belum ada data*, bukan nol.
6. **Mengenali awal pencatatan.** Data aplikasi dimulai dari nol, tanpa impor data kasir lama, padahal back-end
   selalu mengirim 52 minggu dan mengisi minggu kosong dengan 0. Minggu-minggu awal yang total penjualan seluruh
   tokonya nol dianggap *belum ada data*, karena toko yang menjual sekitar 1.250 ban per minggu tidak pernah punya
   minggu tanpa penjualan sama sekali. Tanpa langkah ini, toko dengan 3 minggu data diprediksi menjual 110 pcs per
   minggu. Dengan langkah ini, prediksinya 1.436 pcs (riwayat penuh: 1.412), dan jawabannya memberi peringatan
   "Penjualan baru tercatat 3 minggu". Kalau belum ada penjualan sama sekali, jawabannya `422 belum_ada_penjualan`.
7. **Mengisi lead time kosong.** Nilai bawaannya 5 hari untuk ban dan velg, dan 3 hari untuk kategori lain,
   sesuai kontrak.
8. **Mengeluarkan pengaruh musim.** Penjualan dibagi faktor musim (×1,26 untuk Nov–Mar) sebelum laju dasar
   tiap ban ditaksir. Selama riwayat belum memuat minimal 4 minggu musim ramai dan 4 minggu musim sepi,
   dipakai rasio 1,26 dari data DS (`RASIO_MUSIM_BAWAAN`), bukan mengabaikan musim.
9. **Menarik deret pendek ke rata-rata.** Ban yang riwayatnya pendek atau jarang laku ditarik ke laju rata-rata
   semua ban (penyusutan Bayes empiris), supaya satu atau dua penjualan kebetulan tidak membuat prediksinya melonjak.
10. **Musim dan acuan per kategori.** Kalau suatu kategori punya ≥ 20 pasangan, musim dan laju acuannya ditaksir
   khusus untuk kategori itu. Kategori yang lebih kecil memakai acuan semua produk.

### Model: Poisson musiman

Untuk setiap pasangan ban dan cabang *i*:

```
laju_i     = (Σ terjual_i + a) / (Σ faktor_musim_minggu + b)
prediksi_i = laju_i × faktor_musim_minggu_depan
```

- `faktor_musim` bernilai 1,26 untuk Nov–Mar dan 1 di bulan lain. Nilainya ditaksir ulang dari riwayat yang
  dikirim, atau memakai rasio dari data DS kalau riwayatnya belum memuat kedua musim.
- `a` dan `b` adalah parameter sebaran Gamma yang ditaksir dari semua deret (Bayes empiris). Deret yang datanya
  banyak hampir tidak terpengaruh `a` dan `b`. Deret yang datanya sedikit ditarik ke rata-rata.
- **Rentang 80%** diambil dari kuantil Poisson. Kalau data lebih bergejolak dari Poisson, kuantilnya diambil
  dari Binomial Negatif. Ekornya dikalibrasi ulang pada 8 minggu terakhir, terpisah untuk ban laris dan ban
  jarang laku.

Parameter model (laju tiap ban, faktor musim, `a`, `b`, dan ekor rentang) dihitung ulang dari riwayat yang dikirim
setiap kali ada permintaan. Satu permintaan berisi 666 pasangan dan 52 minggu selesai sekitar 0,5 detik pada 1 vCPU.
Karena itu tidak ada berkas bobot model yang perlu dilatih atau disinkronkan, dan model selalu memakai data terbaru.
Salinan model beserta notebook Colab untuk mencobanya ada di [folder model di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).

Yang tetap untuk satu rilis adalah **versi model dan metrik evaluasinya**. Keduanya ditulis backtest ke
`asah_ai/model_terpasang.json`, ikut masuk image, dan dilaporkan `GET /v1/model`. Back-end memanggil kesehatan,
model, lalu prediksi, dan menolak hasilnya kalau `versi_model` ketiganya berbeda, jadi versi tidak boleh berubah
di setiap permintaan. Versi baru muncul hanya kalau backtest dijalankan ulang dan image dibangun ulang.

### Perbandingan model

Sepuluh kandidat diuji dengan cara dan metrik yang sama: enam disusun AE, dan empat meniru metode tim Data Science
(notebook dan `model_output/` versi awal buatan Wildan di repo DS `capstone-project-bejoban`). Hasil lengkapnya ada di
`laporan/hasil_backtest.md`, dan bisa diulang dengan `uv run python -m asah_ai.backtest --data ../data --keluar laporan`.

| Model | Cara kerja |
|---|---|
| Rata-rata 4 minggu (baseline) | rata-rata penjualan 4 minggu terakhir |
| Rata-rata 13 minggu | rata-rata 13 minggu terakhir |
| **Poisson musiman** | laju jual per ban × faktor musim, dengan penyusutan ke rata-rata |
| SBA + musim | Croston dengan koreksi Syntetos–Boylan, khusus untuk permintaan yang jarang |
| LightGBM | gradient boosting global (objektif Poisson) dengan fitur lag, rata-rata bergerak, musim, merek, ukuran ring, dan cabang |
| LightGBM koreksi Poisson | LightGBM yang hanya mempelajari sisa kesalahan Poisson musiman |
| DS: SARIMA / Prophet / LightGBM total + porsi | metode DS: meramal **total** penjualan semua ban dengan SARIMA, Prophet, atau LightGBM rekursif (regresor musim hujan Nov–Mar), lalu membaginya ke tiap ban menurut porsi penjualan historisnya |
| DS: rata-rata 3 model + porsi | rata-rata ketiga ramalan total di atas, lalu dibagi menurut porsi (ini yang dipakai DS di `rekomendasi_stok_ban.json`) |

**Catatan soal metode DS.** Model di `model_output/` DS dilatih dari data kasir lama (`clean-data.csv`, 8 minggu,
satu cabang) dan dinilai dengan MAE total harian, jadi angkanya tidak bisa dibandingkan langsung. Karena itu
metodenya disalin ke backtest ini dan diuji pada data yang sama dengan kandidat lain. Data kita mingguan, jadi
musiman 7 hari di model DS diganti regresor musim hujan saja (`metode_ds` di `asah_ai/model.py`).

**Metrik:**

- **WAPE mingguan** (metrik utama): total |aktual − prediksi| dibagi total aktual. MAPE tidak dipakai sebagai
  metrik utama karena 47,6% minggu penjualannya nol, sehingga MAPE tidak terdefinisi.
- **WAPE total periode**: kesalahan jumlah 12 minggu per ban. Angka ini paling dekat dengan keputusan
  memesan barang.
- **Bias**: total prediksi dibanding total aktual. Bias negatif berarti model meremehkan penjualan.

**Hasil** (5 titik waktu, masing-masing memprediksi 12 minggu ke depan, dijalankan di Google Colab):

| Model | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) | Selisih WAPE dari yang terendah, rentang 95% | Waktu 5 titik (detik) |
|---|---|---|---|---|---|
| DS: Prophet total + porsi | 47,5 | 15,9 | −0,7 | – | 1,6 |
| DS: rata-rata 3 model + porsi | 47,6 | 16,0 | −0,5 | 0,03 s.d. 0,13 | 1,7 |
| DS: SARIMA total + porsi | 47,6 | 15,9 | 0,6 | 0,04 s.d. 0,16 | 0,8 |
| SBA + musim | 47,6 | 16,2 | −1,5 | 0,04 s.d. 0,18 | 0,3 |
| **Poisson musiman** (dipasang) | **47,7** | **15,9** | 0,6 | 0,11 s.d. 0,24 | 0,03 |
| LightGBM koreksi Poisson | 47,8 | 15,9 | 0,6 | 0,19 s.d. 0,37 | 17,0 |
| DS: LightGBM total + porsi | 48,0 | 16,6 | −1,3 | 0,35 s.d. 0,73 | 0,2 |
| LightGBM | 48,4 | 17,3 | −0,1 | 0,6 s.d. 1,4 | 152,1 |
| Rata-rata 13 minggu | 49,2 | 20,1 | −0,5 | 1,5 s.d. 2,1 | 0,0 |
| Rata-rata 4 minggu (baseline) | 51,8 | 27,4 | −2,7 | 3,8 s.d. 4,8 | 0,0 |

Rentang 95% selisih dihitung dengan bootstrap per produk, bukan per baris, karena minggu-minggu dari produk yang
sama saling berkaitan. Kolom waktu adalah total untuk kelima titik di runtime CPU Google Colab, dan nilainya
berubah mengikuti beban mesin.

**Aturan memilih:**

1. Ambil WAPE mingguan terendah.
2. Kalau rentang 95% selisih dengan model itu memuat nol, berarti selisihnya tidak meyakinkan. Dari model-model
   yang seri, pilih yang paling sederhana.
3. Kalau masih seri, pilih yang WAPE total periodenya terendah, karena jumlah pesanan dihitung dari total kebutuhan
   beberapa minggu.

Aturan ketiga ditambahkan setelah backtest pertama menunjukkan SBA dan Poisson musiman seri. Sebelumnya, pemecah
serinya adalah WAPE mingguan, yang akan memilih SBA hanya karena selisih 0,06 poin, jauh di dalam rentang derau.

**Hasil aturan dan pengecualiannya.** Setelah metode DS ikut diuji, aturan di atas memilih **DS: Prophet total +
porsi**. Selisihnya dari Poisson musiman 0,17 poin WAPE mingguan, dengan rentang 95% 0,11 s.d. 0,24 yang tidak memuat
nol. Layanan **tetap memakai Poisson musiman**. Ini keputusan di luar aturan, diambil setelah melihat hasil, dan
sengaja ditulis di sini supaya pembaca bisa menilainya sendiri. Laporan backtest juga mencatat keduanya:
"pemenang menurut aturan" dan "dipasang di layanan" (`MODEL_TERPASANG` di `asah_ai/backtest.py`).

**Alasan memilih Poisson musiman:**

1. **Selisihnya tidak berarti untuk keputusan toko.** 0,17 poin sama dengan kira-kira 0,2 ban per 100 ban terjual.
   Untuk jumlah pesanan 12 minggu, dasar restock, Poisson musiman dan Prophet + porsi sama-sama 15,9%. Dibanding
   baseline, Poisson musiman jauh lebih baik: 47,7% vs 51,8% per minggu dan 15,9% vs 27,4% untuk jumlah 12 minggu.
2. **Metode DS menganggap porsi tiap ban tidak pernah berubah.** Ramalan total dibagi menurut porsi historis, jadi
   ban yang mulai laris, mulai ditinggal, atau baru masuk katalog tetap diberi porsi lamanya. Di data ini porsi tiap
   ban memang stabil, dan itu yang membuat metode DS unggul tipis. Pada uji ketahanan dengan tren per ban,
   Poisson musiman 47,6 sedangkan Prophet + porsi 49,4. Aplikasi BejoStock mulai dari data kosong dan katalognya
   akan berubah, jadi kondisi ini yang lebih mungkin terjadi.
3. **Bisa memprediksi produk baru.** Poisson musiman menarik produk yang riwayatnya pendek ke laju rata-rata
   (penyusutan). SBA memprediksi nol untuk produk yang belum pernah laku.
4. **Rentang restock langsung dari sebarannya.** Batas q80 dan q95 untuk saran tanggal dan jumlah pesan dihitung
   dari sebaran Poisson atau Binomial Negatif per ban. Metode porsi hanya memberi angka rata-rata.
5. **Ringan untuk server tim.** Hitungannya 0,03 detik untuk kelima titik, tanpa berkas bobot dan tanpa Prophet atau
   cmdstan di image Docker. Model yang lebih rumit (LightGBM) tidak lebih baik: karena penjualan mingguan hampir
   seacak Poisson, fitur lag tidak membawa informasi tambahan.

**Awal musim ramai** (prediksi dibuat 2 Nov 2026, 6 minggu ke depan):

| Model | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| DS: Prophet total + porsi | 43,2 | 18,8 | −4,0 |
| DS: rata-rata 3 model + porsi | 43,2 | 18,4 | −2,1 |
| DS: SARIMA total + porsi | 43,3 | 18,4 | −1,4 |
| **Poisson musiman** | **43,3** | **18,4** | −1,4 |
| DS: LightGBM total + porsi | 43,3 | 18,4 | −0,9 |
| LightGBM koreksi Poisson | 43,4 | 18,4 | −1,6 |
| SBA + musim | 43,5 | 18,8 | −2,8 |
| LightGBM | 43,9 | 19,9 | −3,4 |
| Rata-rata 13 minggu | 47,5 | 29,3 | −21,8 |
| Rata-rata 4 minggu (baseline) | 50,8 | 35,1 | −22,5 |

Rata-rata bergerak meremehkan penjualan sekitar 22% saat musim ramai mulai, karena belum melihat kenaikan musim.
Kalau dipakai untuk memesan, stok ban laris akan kurang tepat di bulan paling ramai. Model yang memakai musim
berada dalam selisih 0,3 poin satu sama lain.

**Uji ketahanan.** Data latih hanya satu set, jadi keempat skenario berikut dibuat dari data penjualan tetapi
sengaja dibuat berbeda: penjualan lebih bergejolak, ada tren naik atau turun per ban, musim yang berbeda tiap ban,
dan stok yang sering kosong. WAPE mingguan:

| Model | Data penjualan | Lebih bergejolak | Tren per ban | Musim beda tiap ban | Stok sering kosong | Rata-rata |
|---|---|---|---|---|---|---|
| SBA + musim | 47,6 | 66,3 | 48,2 | 48,9 | 57,5 | **53,7** |
| **Poisson musiman** | 47,7 | 66,4 | **47,6** | 49,7 | 57,6 | **53,8** |
| LightGBM koreksi Poisson | 47,8 | 66,7 | 48,9 | 49,7 | 57,6 | 54,1 |
| DS: Prophet total + porsi | 47,5 | 66,1 | 49,4 | 49,8 | 57,9 | 54,2 |
| DS: rata-rata 3 model + porsi | 47,6 | 66,3 | 49,5 | 49,8 | 57,6 | 54,2 |
| DS: SARIMA total + porsi | 47,6 | 66,4 | 49,5 | 49,8 | 57,6 | 54,2 |
| DS: LightGBM total + porsi | 48,0 | 66,4 | 49,8 | 49,7 | 57,6 | 54,3 |
| LightGBM | 48,4 | 66,7 | 49,2 | 49,7 | 58,5 | 54,5 |
| Rata-rata 13 minggu | 49,2 | 68,1 | 47,8 | 50,2 | 59,3 | 54,9 |
| Rata-rata 4 minggu (baseline) | 51,8 | 71,4 | 48,9 | 52,1 | 62,2 | 57,3 |

Begitu data berbeda dari data latih DS, keunggulan metode DS hilang. Poisson musiman dan SBA tetap di urutan
teratas.

#### Perbandingan dengan model anggota tim DS

Selain metode di `model_output/` (tabel di atas), setiap anggota tim Data Science juga membuat model di notebook
masing-masing. Semua model itu diuji ulang di Google Colab dengan cara yang sama dengan backtest layanan, supaya
angkanya bisa dibandingkan langsung:

- **Data sama persis:** `data-clean/` dari repo DS `muchammadwr/capstone-project-bejoban` (SHA-256 keempat berkas
  identik dengan data backtest ini).
- **Cara uji sama:** 5 titik waktu (minggu ke-24, 28, 32, 36, 40). Dari setiap titik diramal 12 minggu ke depan,
  dan model dilatih ulang hanya dari data sebelum titik itu.
- **Kode notebook dijalankan apa adanya.** Yang diubah hanya cara memuat data (dan daftar titik untuk uji 5 titik).
  Notebook dan skrip uji ulangnya milik masing-masing anggota, jadi tidak disalin ke repo ini.
- **Sudah dicek setia:** dengan konfigurasi asli setiap notebook, angka yang keluar sama dengan angka yang
  dilaporkan notebook itu sendiri.

**Siapa membuat apa**

| Model | Dibuat oleh | Tempat | Cara kerja | Hasil menurut notebook sendiri |
|---|---|---|---|---|
| **Poisson musiman** (dipasang di layanan) | Bintang (AE) | `ai/asah_ai/model.py` | laju jual per produk dan cabang dengan penyusutan ke rata-rata, dikali faktor musim hujan Nov–Mar | backtest di atas: WAPE 47,7 dan total 12 minggu 15,9 |
| SARIMA / Prophet / LightGBM total + porsi | Wildan (DS), versi awal 16 Des | `model_output/` di repo DS (dihapus 18 Des) | meramal total penjualan semua ban, lalu dibagi ke tiap ban menurut porsi historisnya | MAE total harian pada data kasir lama, tidak bisa dibandingkan langsung |
| LightGBM pooled kuantil (P10, P50, P90) | Wildan (DS) | `notebook-wildan/` di repo DS | satu model LightGBM untuk semua deret, fitur `lag_1`, `lag_2`, `roll_mean_4`, `roll_mean_8`, musim, dan atribut produk; P50 dipakai sebagai ramalan | WAPE 46,4%, ramalan 1 minggu ke depan |
| Hibrida Prophet + Croston (`prediksi_stok.ipynb`) | Hanidura (DS) | notebook Colab Hanidura | deret dibagi menurut pola permintaan: Prophet untuk deret *smooth*, Croston/SBA untuk deret *intermittent*, LightGBM global Tweedie (*direct multi-horizon*) untuk deret tanpa riwayat | WAPE 48,7 dan total 12 minggu 17,6 (2 titik × 12 minggu) |
| Hibrida *blending* (`model_prediksi_stok_hybrid-v2.ipynb`) | Hanidura (DS) | notebook Colab Hanidura | segmentasi SBC, lalu campuran tetap: *smooth* = 0,6 Prophet + 0,4 LightGBM, sisanya = 0,7 LightGBM + 0,3 SBA | WAPE 46,4 lawan baseline 47,2 (uji 2 minggu, ramalan 1 minggu ke depan) |

**Hasil dengan cara uji yang sama** (5 titik × 12 minggu; rentang 95% selisih WAPE terhadap Poisson musiman
dihitung dengan bootstrap per produk, positif berarti lebih buruk):

| Model | Pembuat | WAPE mingguan (%) | WAPE total 12 minggu (%) | Bias (%) | Rentang 95% selisih |
|---|---|---|---|---|---|
| Prophet total + porsi | Wildan, versi awal (`model_output`) | 47,5 | 15,9 | −0,7 | −0,24 s.d. −0,11 |
| **Poisson musiman** | **Bintang (AE)** | **47,7** | **15,9** | +0,6 | – |
| LightGBM global Tweedie | Hanidura | 49,1 | 20,2 | −6,4 | 0,82 s.d. 2,02 |
| Hibrida Prophet + Croston (model final) | Hanidura | 49,6 | 18,6 | +3,6 | 1,60 s.d. 2,26 |
| Croston/SBA | Hanidura | 49,7 | 21,2 | −9,5 | 1,58 s.d. 2,62 |
| LightGBM pooled P50 | Wildan | 50,0 | 33,4 | −27,2 | 0,84 s.d. 3,53 |
| Rata-rata 4 minggu (baseline) | – | 51,8 | 27,4 | −2,7 | 3,61 s.d. 4,64 |
| Batas kira-kira di data ini (laju sebenarnya diketahui) | – | ≈46,7 | ≈12,1 | – | – |

Hibrida *blending* (hybrid-v2) tidak ada di tabel ini karena hanya bisa meramal 1 minggu ke depan. Hasilnya dengan
cara ujinya sendiri ada di bawah.

**Model Wildan: LightGBM pooled kuantil**

- Angka 46,4% di notebook berasal dari ramalan **1 minggu ke depan**: fitur lag di data uji dihitung dari penjualan
  aktual minggu sebelumnya. Layanan harus meramal 12 minggu sekaligus tanpa tahu penjualan di tengah jalan, jadi
  angka itu tidak bisa dibandingkan langsung dengan backtest 12 minggu.
- Dengan cara uji notebook itu sendiri (latih sampai minggu ke-39, uji minggu ke-40 sampai 51, 1 minggu ke depan):
  LightGBM P50 46,4 dengan bias −19,2%, Poisson musiman 45,4 dengan bias −0,2%, baseline rata-rata 4 minggu 49,9.
  Angka LightGBM dan baseline sama persis dengan notebook, dan cakupan P10–P90 juga sama (87,4%).
- P50 adalah **median**. Untuk ban yang laku kurang dari 1 per minggu, mediannya 0, sehingga 51% ramalan 12 minggu
  bernilai tepat 0. Menebak 0 menurunkan WAPE mingguan tetapi membuat total kebutuhan kurang. Poisson musiman yang
  dipaksa menebak median juga "membaik" ke 43,9, tetapi biasnya menjadi −10,7%, jadi cara ini tidak dipakai.
- Saat meramal 12 minggu secara rekursif, median dimasukkan lagi sebagai lag, sehingga ramalan turun tiap minggu:
  dari 82% penjualan aktual di minggu ke-1 sampai 63% di minggu ke-12. Poisson musiman tetap di 98–104%. Pola yang
  sama terlihat di `prediksi_mingguan_ban.csv` DS: total ramalan turun dari 1.310 ban per minggu (14 Des 2026) ke
  1.105 (1 Mar 2027), padahal rata-rata musim hujan di data 1.412.
- Varian yang juga dicoba dengan cara uji 12 minggu: LightGBM P50 dengan cadangan per ukuran ring untuk deret nol
  (WAPE 50,5, total 33,8) dan LightGBM dengan objektif Poisson (WAPE 52,2, total 24,1, bias −4,6%). Objektif Poisson
  memperbaiki bias dan total 12 minggu, tetapi WAPE mingguannya lebih buruk, jadi tidak ada varian LightGBM yang
  menyusul Poisson musiman di data ini.

**Model Hanidura 1: hibrida Prophet + Croston (`prediksi_stok.ipynb`)**

- Dengan konfigurasi asli notebook (titik minggu ke-28 dan 40), urutannya sama dengan uji 5 titik: Poisson 47,1,
  hibrida 48,8, Croston 48,8, LightGBM 49,1, baseline 51,4. Angka hibrida, Croston, LightGBM, dan baseline sama
  dengan yang dilaporkan notebook.
- Per segmen yang dibuat notebook (WAPE mingguan / total 12 minggu): di segmen *smooth* hibrida 37,1 / 14,3,
  LightGBM 36,7 / 16,0, Poisson musiman 34,9 / 11,6; di segmen *intermittent* hibrida 106,7 / 37,9, LightGBM
  105,4 / 39,4, Poisson musiman 105,8 / 35,3.
- Cakupan rentang 80% hibrida 81,6%, sudah tepat. Rentang Poisson di layanan dikalibrasi ke sekitar 81%.
- Penyebab selisih yang ditemukan: musim hujan diset Oktober–Maret, padahal Oktober di data termasuk musim sepi
  (sekitar 1.106 ban per minggu lawan 1.410 di Nov–Mar), sehingga Prophet kelebihan 5–12% di minggu yang memuat
  Oktober; Croston meramal datar tanpa musim, sehingga kurang sampai 15% saat masuk musim hujan; alfa Croston dan
  jenis tren Prophet dipilih dari periode uji itu sendiri (notebook sudah menyebut ini sedikit optimistis); dan
  LightGBM memberi ramalan positif untuk deret yang tidak pernah laku.
- Yang patut ditiru dari notebook ini: backtest 12 minggu dari beberapa titik, evaluasi per segmen dan per
  horizon, uji produk baru, dan rentang 80% yang cakupannya tepat.

**Model Hanidura 2: hibrida *blending* (`model_prediksi_stok_hybrid-v2.ipynb`)**

Notebook ini hanya meramal minggu depan, sedangkan kontrak API meminta 12 minggu. Dengan cara ujinya sendiri (latih
sampai minggu ke-49, uji minggu ke-50 dan 51, lag dari data aktual):

| Model | Pembuat | WAPE (%) | Bias (%) |
|---|---|---|---|
| Rata-rata 4 minggu bergulir (baseline notebook) | – | 47,2 | −5,4 |
| SBA alfa 0,15 | Hanidura | 47,3 | −24,7 |
| LightGBM global | Hanidura | 48,9 | −1,3 |
| Hibrida *blending* (model final) | Hanidura | 46,3 | −9,1 |
| **Poisson musiman** | **Bintang (AE)** | **42,6** | −5,3 |

Uji 2 minggu sangat dipengaruhi kebetulan: pada jendela 2 minggu lain (minggu ke-28 sampai 51), WAPE Poisson
musiman berkisar 42,2 sampai 50,4 dan selalu lebih baik dari rata-rata 4 minggu. Catatan lain: SBA memakai
`p_eff = max(p_hat, nol_di_akhir + 1)` sehingga ramalannya kurang sekitar 25%, bobot campuran 0,6/0,4 dan 0,7/0,3
belum diuji, dan segmen SBC dihitung dari seluruh data termasuk minggu uji.

**Kesimpulan perbandingan**

- Poisson musiman dan metode top-down `model_output` DS seimbang: selisih WAPE mingguan 0,17 poin dan WAPE total
  12 minggu sama. Alasan memilih Poisson musiman ditulis di atas.
- Model notebook Wildan dan Hanidura lebih buruk dengan selisih yang meyakinkan (rentang 95% tidak memuat nol). Untuk
  total 12 minggu, yang dipakai menghitung jumlah pesanan, selisihnya 2,7 sampai 17,5 poin.
- **WAPE mingguan perlu dibaca bersama bias.** Model yang sering menebak terlalu rendah tampak bagus di WAPE
  mingguan, tetapi membuat jumlah pesanan kurang.
- Semua model sudah dekat dengan batas kira-kira di data ini (≈46,7). Batas ini dihitung dengan memberi tahu laju
  sebenarnya tiap deret (ditaksir dari seluruh 52 minggu). Total penjualan semua ban per minggu hampir tetap
  (koefisien variasi 3,7% di musim hujan dan 2,6% di musim kemarau), dan setelah musim dikeluarkan sebarannya hampir
  persis Poisson (rasio ragam terhadap rata-rata 0,975, autokorelasi lag-1 −0,02). Bentuk data ini memang cocok
  untuk Poisson musiman, jadi perbandingan perlu diulang setelah aplikasi mengumpulkan transaksi sungguhan.

#### Model tim Data Science untuk side quest DS

Bagian ini merangkum model buatan anggota tim Data Science menurut butir side quest DS "Model Prediksi untuk Fitur
Aplikasi" dan "Penyediaan Data untuk Model AI". Isinya diambil dari notebook dan README masing-masing anggota,
ditambah hasil uji ulang di atas. Notebook dan berkas modelnya ada di repo DS `muchammadwr/capstone-project-bejoban`
dan di [folder model tim di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).

**Model yang dibuat**

| Pembuat | Model | Jenis tugas | Horizon | Keluaran |
|---|---|---|---|---|
| Muchammad Wildan Alkautsar (DS), ds809b6y1039 | LightGBM pooled kuantil (`lgbm_pooled_p10/p50/p90.pkl`) | forecasting mingguan per ban dan cabang | 12 minggu (rekursif) | prediksi P50, rentang P10–P90, rekomendasi restock |
| Muchammad Wildan Alkautsar (DS), versi awal 16 Des | SARIMA, Prophet, dan LightGBM untuk total penjualan ban, lalu dibagi menurut porsi (`model_output/`) | forecasting total harian | 30 hari | ramalan total dan rekomendasi stok per ban |
| Hanidura Ayatulloh (DS), ds006b6y0710 | Hibrida per segmen: Prophet (*smooth*), Croston/SBA (*intermittent*), LightGBM global Tweedie *direct multi-horizon* (tanpa riwayat) | forecasting mingguan per ban dan cabang | 12 minggu | prediksi, rentang 80%, rekomendasi restock |
| Hanidura Ayatulloh (DS), ds006b6y0710 | Hibrida *blending* hybrid-v2: segmentasi SBC, *smooth* = 0,6 Prophet + 0,4 LightGBM, sisanya = 0,7 LightGBM + 0,3 SBA | forecasting mingguan per ban dan cabang | 1 minggu | prediksi dan rentang 80% |

**Feature engineering dan pengaruhnya**

- **Wildan:** `lag_1`, `lag_2`, `roll_mean_4`, `roll_mean_8` (digeser 1 minggu supaya tidak bocor), `bulan`,
  `minggu_ke`, `is_musim_hujan` (Nov–Mar), `cabang_kode`, `merek_grup` (8 merek teratas + lainnya), `kategori`,
  serta `lebar`, `profil`, dan `ring` yang diparsing dari teks ukuran. `produk_kode` sengaja tidak dipakai supaya
  model bisa meramal produk baru dari atributnya. Fitur yang paling banyak dipakai model: `roll_mean_8`,
  `roll_mean_4`, dan `lebar`; `is_musim_hujan` paling jarang dipakai. Notebook belum menguji pengaruh tiap fitur
  dengan membuangnya satu per satu.
- **Hanidura:** atribut kategori, merek teratas, ring, dan cabang; horizon dijadikan fitur sehingga satu LightGBM
  melayani 12 minggu. Hybrid-v2 menambah `roll_std_4`, `nonzero_rate_4`, `weeks_since_last_sale`, rata-rata penjualan
  produk sejenis (`peer_cat_ring_lag1`), `week_of_year`, `month`, dan `musim_hujan`. Notebook pertama juga menyetel
  alfa Croston dan jenis tren Prophet (linear atau datar).
- **Temuan dari uji ulang:** fitur musim hujan di notebook Hanidura mencakup Oktober, padahal Oktober di data
  termasuk musim sepi, sehingga Prophet kelebihan 5–12% di minggu yang memuat Oktober. Pada model Wildan, fitur lag
  membuat ramalan 12 minggu turun tiap minggu (dari 82% menjadi 63% penjualan aktual), karena median ramalan
  dimasukkan lagi sebagai lag.

**Pengujian pada data yang disisihkan dan pencegahan kebocoran**

| Model | Pembagian data | Hasil menurut notebook | Catatan kebocoran |
|---|---|---|---|
| LightGBM kuantil (Wildan) | berbasis waktu: latih sampai 14 Sep 2026 (25.974 baris), uji 12 minggu berikutnya (7.992 baris) | WAPE 46,4 lawan baseline 49,9, cakupan P10–P90 87,4% | lag dan rata-rata bergerak digeser; tetapi lag di data uji memakai penjualan aktual, jadi ini ramalan 1 minggu ke depan |
| Hibrida Prophet + Croston (Hanidura) | *rolling origin* 2 titik × 12 minggu (uji 29 Jun–14 Sep dan 21 Sep–7 Des 2026) | WAPE total 12 minggu 17,6 lawan baseline 26,9 | segmentasi dihitung ulang dari data sebelum tiap titik; alfa Croston dan tren Prophet dipilih dari periode uji itu sendiri (disebut di notebook) |
| Hybrid-v2 (Hanidura) | 2 minggu terakhir sebagai data uji | WAPE 46,3 lawan baseline 47,2 | segmen SBC dihitung dari seluruh data, termasuk minggu uji |

Hasil dengan cara uji yang sama untuk semua model (5 titik × 12 minggu) ada di tabel "Hasil dengan cara uji yang
sama" di atas.

**Perbandingan dan keterbatasan**

- Urutan dengan cara uji yang sama: Poisson musiman 47,7; hibrida Hanidura 49,6; LightGBM P50 Wildan 50,0;
  baseline 51,8 (WAPE mingguan). Metode total + porsi versi awal Wildan 47,5, seimbang dengan Poisson musiman.
- LightGBM P50 Wildan meremehkan total kebutuhan (bias −27,2%), karena median ban yang jarang laku bernilai 0.
- Croston/SBA di model Hanidura meramal datar tanpa musim, sehingga kurang sampai 15% saat masuk musim hujan.
- Hybrid-v2 hanya meramal 1 minggu ke depan, sedangkan kontrak API meminta 12 minggu, dan bobot campurannya belum
  diuji.
- Semua model dilatih dari data semi-sintetis: tanggal dan kode cabangnya dibuat tim DS (lihat bagian Data).

**Integrasi dan penyediaan data**

- Prediksi yang tampil di aplikasi berasal dari Poisson musiman (AE). Model DS tidak dipasang di layanan. Model DS
  dijalankan ulang dan dibandingkan dengan cara uji yang sama, dan hasil perbandingan itu menjadi dasar memilih
  model layanan.
- Data latih tim DS dipakai langsung oleh layanan untuk backtest dan pengujian. `data-clean/contoh_request_prediksi.json`
  milik DS sudah berbentuk permintaan `POST /v1/prediksi` sesuai kontrak (333 produk, 666 stok, 34.632 baris riwayat),
  sehingga layanan bisa diuji dengan data lengkap tanpa mengubah format.
- Penjelasan isi setiap berkas data ada di tabel bagian [Data](#data) dan di README notebook Wildan.

### Pengujian pada data yang disisihkan

Pengujian memakai backtest dengan titik awal bergulir (*rolling origin*):

- Di setiap titik (minggu ke-24, 28, 32, 36, dan 40), model hanya melihat riwayat **sebelum** titik itu.
  Dua belas minggu sesudahnya disisihkan sebagai data uji.
- Setelan model juga dipilih hanya dari riwayat sebelum titik, dengan menyembunyikan 8 minggu terakhirnya sebagai
  data validasi. Data uji tidak pernah dipakai untuk memilih apa pun.
- Fungsi model hanya menerima matriks riwayat sampai titik prediksi, jadi data masa depan tidak bisa bocor
  (`asah_ai/model.py`).

Metriknya sesuai jenis tugas, yaitu peramalan jumlah. F1-score (klasifikasi) dan precision@k (rekomendasi) tidak
cocok di sini. MAPE juga tidak dipakai sebagai metrik utama karena tidak terdefinisi di minggu tanpa penjualan, jadi
dipakai WAPE, WAPE total 12 minggu, bias, dan cakupan rentang:

| Uji | Hasil Poisson musiman |
|---|---|
| WAPE mingguan, 5 titik × 12 minggu | 47,7% (baseline 51,8%) |
| WAPE total 12 minggu | 15,9% (baseline 27,4%) |
| Cakupan rentang 80%, ban jarang laku | 81,0% |
| Cakupan rentang 80%, ban laris (≥ 2 per minggu) | 81,4% |

Angka inilah yang dilaporkan `GET /v1/model` dan disimpan back-end di tabel `model_forecast`. Isinya `wape`,
`mape`, dan `wape_baseline` (rata-rata 4 minggu). MAPE hanya dihitung pada minggu yang ada penjualannya.

### Penyetelan dan pengaruhnya

Semua angka di bagian ini berasal dari backtest yang sama (5 titik × 12 minggu) dan tercatat di
`laporan/hasil_backtest.md`.

**Bobot data lama (`waktu_paruh`).** Setelan ini dipilih otomatis di setiap titik dengan menyembunyikan 8 minggu
terakhir dari riwayat yang tersedia. Pilihan yang diuji adalah semua minggu sama berat, atau bobot yang mengecil
setengahnya tiap 26, 13, atau 6 minggu.

| Setelan | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| Dipilih otomatis per titik | 47,7 | 15,9 | 0,6 |
| **Semua minggu sama berat (dipakai layanan)** | **47,7** | **15,9** | 0,6 |
| Waktu paruh 26 minggu | 47,8 | 16,0 | 0,5 |
| Waktu paruh 13 minggu | 47,9 | 16,3 | 0,5 |
| Waktu paruh 6 minggu | 48,5 | 17,7 | 0,3 |

Pemilihan otomatis memilih "semua minggu sama berat" di kelima titik. Makin besar bobot untuk minggu-minggu
terakhir, makin buruk hasilnya, karena laju jual tiap ban stabil sepanjang tahun. Mengikuti minggu terakhir
justru membuat model terbawa derau. Karena itu layanan memakai setelan ini secara tetap.

**Penyusutan ke rata-rata.** Pada ban dengan riwayat penuh, penyusutan tidak berpengaruh: WAPE 47,7% dengan
penyusutan dan 47,6% tanpanya. Kegunaannya baru terlihat pada produk baru. Untuk menguji ini, 30% deret dipilih
acak dan riwayatnya disembunyikan kecuali *k* minggu terakhir:

| Riwayat produk baru | WAPE total 12 minggu, dengan penyusutan | tanpa penyusutan | WAPE mingguan, dengan | tanpa |
|---|---|---|---|---|
| 1 minggu | **41,0** | 46,1 | 58,7 | 57,6 |
| 2 minggu | **31,5** | 33,1 | 52,1 | 51,0 |
| 4 minggu | **25,7** | 26,3 | 49,0 | 48,5 |
| 8 minggu | 20,2 | 20,3 | 46,7 | 46,4 |
| 13 minggu | 17,4 | 17,4 | 45,6 | 45,4 |

Penyusutan menurunkan galat jumlah 12 minggu untuk produk yang riwayatnya baru 1–4 minggu, misalnya dari 46,1%
menjadi 41,0% untuk produk berumur seminggu. Jumlah inilah yang dipakai untuk menghitung pesanan. Galat
mingguannya sedikit naik, sekitar 1 poin, karena prediksi ditarik ke rata-rata dan tidak lagi mengikuti satu
minggu yang kebetulan. Mulai 8 minggu, pengaruhnya hilang. Layanan tetap memakai penyusutan karena
rekomendasi restock bergantung pada jumlah, bukan pada minggu per minggu.

**Asumsi musim ramai.** Bulan-bulan yang dianggap ramai diuji satu per satu:

| Asumsi | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| **Nov–Mar (dipakai)** | **47,7** | **15,9** | 0,6 |
| Okt–Mar | 49,0 | 17,0 | 4,4 |
| Nov–Apr | 47,7 | 15,9 | 0,0 |
| Tanpa musim | 50,1 | 20,0 | 10,0 |

Tanpa faktor musim, WAPE naik 2,4 poin. Nov–Apr setara dengan Nov–Mar, jadi batas akhir musim masih perlu
dipastikan ke pemilik toko.

**Kalibrasi rentang 80%.** Penjualan selalu bulat, jadi kuantil 10% dan 90% sebaran Poisson mencakup lebih dari
80% kejadian. Ekor rentang dikalibrasi pada 8 minggu terakhir, terpisah untuk dua kelompok. Kalau satu ekor
dipakai untuk semua ban, rentang ban laris menjadi terlalu sempit (sekitar 66%).

| Kelompok | Cakupan sebelum kalibrasi | Sesudah kalibrasi |
|---|---|---|
| Laku < 2 per minggu | 94,7% | 81,0% |
| Laku ≥ 2 per minggu | 88,1% | 81,4% |

**Kandidat lain juga disetel dengan cara yang sama.** Grid untuk LightGBM adalah jumlah daun 7–63 dan jumlah
pohon 300–800. Untuk SBA, grid-nya alfa 0,03–0,2. Semuanya dipilih otomatis di setiap titik, sehingga
perbandingannya adil: setiap model diuji dengan setelan terbaiknya.

### Keseimbangan data

Tugas ini peramalan jumlah, bukan klasifikasi, jadi tidak ada label kelas. Yang diperiksa adalah padanannya:
seberapa timpang sebaran data antarkelompok di dataset DS.

| Kelompok | Jumlah | Porsi |
|---|---|---|
| Minggu tanpa penjualan | 16.489 dari 34.632 baris | 47,6% |
| Pasangan ban-cabang laku ≥ 2 per minggu | 162 dari 666 | 24,3% |
| Pasangan laku 0,5–2 per minggu | 214 dari 666 | 32,1% |
| Pasangan laku < 0,5 per minggu | 290 dari 666 | 43,5% |
| Penjualan cabang BTU : KRG | 69,8% : 30,2% | – |

Datanya memang timpang: hampir separuh minggu bernilai nol dan ban jarang laku paling banyak. Ini ditangani tanpa oversampling
atau undersampling, karena keduanya akan mengubah volume penjualan yang justru ingin diprediksi:

- Sebaran Poisson memodelkan minggu nol secara wajar, jadi minggu nol tidak perlu dibuang atau diberi bobot khusus.
- Ban yang jarang laku ditarik ke rata-rata, supaya satu penjualan kebetulan tidak membuat prediksinya melonjak.
- Kalibrasi rentang dilakukan terpisah untuk ban laris dan ban jarang laku, supaya kelompok yang besar tidak
  menentukan hasil kelompok yang kecil.
- Metrik utama adalah WAPE, yang tetap terdefinisi pada minggu nol. MAPE hanya dihitung pada minggu yang ada
  penjualannya.

### Rekomendasi restock

Rekomendasi dihitung dari prediksi, stok sekarang, batas minimum, dan lead time (`asah_ai/restock.py`):

- **Target stok:** cukup dengan peluang 95% untuk masa lead time ditambah 7 hari, yaitu sampai perhitungan
  mingguan berikutnya.
- **`prediksi_kebutuhan`:** rata-rata kebutuhan selama lead time, dibulatkan ke atas.
- **`safety_stock`:** target dikurangi kebutuhan. Jadi `saran_jumlah` = kebutuhan + safety stock − stok, dan tidak
  pernah negatif. Rumus ini sama dengan rumus di aplikasi.
- **`saran_tanggal`:** hari terakhir memesan supaya stok cukup sampai kiriman datang, dengan peluang 80%. Tanggal
  dan jumlah sengaja memakai peluang berbeda. Kalau tanggal juga memakai 95%, hampir semua ban akan terlihat
  mendesak hari ini.
- **`batas_minimum`** aktif jika nilainya lebih dari nol. Penjelasan menyebut batasnya jika batas itu
  menentukan jumlah pesan atau stok sudah sama dengan atau di bawah batas, termasuk saat perkiraan penjualan
  menentukan jumlah pesan. Contohnya *"Hampir tidak pernah laku. Stok 2 pcs. Pesan 1 pcs hari ini untuk menjaga
  batas minimum 2 pcs."*
- **`penjelasan`:** kalimat pendek (≤ 300 karakter) yang menyebut laju jual, kapan stok habis, dan kapan harus
  memesan. Ditulis Gemini (bagian berikut). Kalau Gemini tidak tersedia, dipakai templat
  (`jelaskan` di `restock.py`), misalnya: *"Diperkirakan laku sekitar 2,5 pcs per minggu. Stok 2 pcs diperkirakan
  habis sekitar 24 Des. Pesan 6 pcs hari ini, karena kiriman butuh sekitar 5 hari."*

### Penjelasan dengan AI generatif

Fitur ini memenuhi checklist Gen AI "fitur tambahan generatif AI dengan API model proprietary". Kodenya ada di
`asah_ai/generatif.py`.

**Pembagian tugas.** Model Poisson musiman menghitung semua angka. Gemini hanya merangkai angka yang sudah jadi
menjadi kalimat, jadi angka rekomendasi tidak pernah berubah karena AI. Alurnya:

```
back-end ──POST /v1/prediksi──▶ layanan AI ──▶ model Poisson musiman: prediksi dan restock (angka)
                                     │
                                     ├──▶ fakta per rekomendasi (angka dan tanggal saja)
                                     │         └──▶ Gemini API, berkelompok 120 rekomendasi per panggilan
                                     │                   └──▶ periksa tiap kalimat
                                     │                          ├─ lolos  → penjelasan dari Gemini
                                     │                          └─ gagal  → penjelasan templat
back-end ◀──── jawaban (sama seperti kontrak) ─┘   back-end menyimpannya di kolom penjelasan_ai
```

**Mengapa Gemini.** Gemini API punya tier gratis yang cukup untuk perhitungan mingguan, mendukung jawaban JSON
dengan skema, dan punya SDK Python resmi (`google-genai`). Model bawaannya `gemini-3.1-flash-lite`, dipilih dari
perbandingan di bawah. Model bisa diganti lewat env `GEMINI_MODEL`.

**Prompt terstruktur** (`SISTEM`, `CONTOH`, `SKEMA` di `generatif.py`):

1. *Instruksi sistem* menjelaskan arti setiap fakta dan 9 aturan menulis: bahasa Indonesia sehari-hari, paling
   panjang 220 karakter, selalu menyebut laku dan stok, hanya memakai angka dari fakta (laju "1 pcs tiap 3 minggu"
   tidak boleh diubah ke desimal), wajib menyebut jumlah dan tenggat kalau perlu pesan, wajib bilang "belum perlu
   pesan" kalau saran 0, menyebut riwayat pendek, tanpa merek atau markdown, menyebut batas minimum kalau itu
   alasan memesan, dan memakai penanda `{stok}`, `{saran}`, `{batas}`, `{habis}` dan `{tenggat}` untuk stok,
   jumlah pesan, batas minimum, tanggal habis dan tenggat pesan.
2. *Contoh few-shot*: tiga pasang contoh masukan dan jawaban berisi enam rekomendasi: pesan hari ini, pesan nanti,
   belum perlu pesan, stok kosong yang hampir tidak pernah laku, stok kosong dengan riwayat pendek, musim hujan,
   barang yang jarang laku, dan pesanan karena batas minimum. Jawaban contoh memakai penanda, dan tes memastikan
   setiap contoh lolos pemeriksaan yang sama.
3. *Skema JSON* untuk jawaban: `{"hasil": [{"id", "penjelasan"}]}`, satu butir untuk setiap rekomendasi.

Contoh fakta yang dikirim untuk satu rekomendasi:

```json
{"id": 0, "laku": "sekitar 2,5 pcs per minggu", "stok": 1, "perkiraan_habis": "16 Des", "saran_jumlah": 4,
 "pesan_paling_lambat": "15 Des", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"}
```

**Penanda angka dan tanggal** (`isi_penanda`). Gemini menulis misalnya *"Stok {stok} pcs diperkirakan habis
{habis}. Pesan {saran} pcs paling lambat {tenggat}."* Kode memeriksa peran tiap penanda sebelum mengisinya
dari fakta. Penanda tertukar ditolak walaupun nilainya sama. Hanya angka laju jual, lama kirim dan riwayat
yang boleh disalin langsung dari fakta. Ketiganya juga boleh ditulis sebagai `{laku}`, `{lead}` dan `{riwayat}`.
Untuk pesanan hari ini, frasa "hari ini" juga diterima.

**Pemeriksaan setiap kalimat** (`periksa`, setelah penanda diisi). Kalimat ditolak dan diganti templat kalau:

- panjangnya di luar rentang 20 sampai 300 karakter, memuat markdown, tautan, atau kata bahasa Inggris;
- memuat bilangan yang ditulis dengan huruf atau angka yang tidak ada di fakta, misalnya tahun,
- tanggal habis, tenggat atau lama kirim tidak sesuai dengan fakta masing-masing,
- angka ada di fakta tetapi di tempat yang salah, sebagai lapis kedua: angka pertama setelah kata "stok" atau
  "sisa" harus sama dengan stok, dan angka pertama setelah kata "pesan" harus sama dengan jumlah pesan (tanggal dan
  lama hari dilewati). Jadi penanda yang tertukar, *"Stok masih {saran} pcs, pesan {stok} pcs"*, juga ditolak;
- fakta berisi `batas_minimum` tetapi kalimat tidak menyebut batas minimum dan angkanya, atau menyatakan stok
  cukup untuk beberapa bulan saat stok sudah sama dengan atau di bawah batas,
- perlu pesan tetapi tidak menyebut jumlah pesan dan tenggatnya, atau malah bilang belum perlu pesan;
- tidak perlu pesan tetapi tidak bilang belum perlu pesan;
- riwayatnya masih pendek tetapi kalimatnya tidak menyebut bahwa angkanya masih kasar.

**Lambat, kuota habis, dan galat.** Back-end menunggu paling lama 120 detik, jadi:

- Semua panggilan Gemini dibatasi 45 detik secara keseluruhan (`GEMINI_BATAS_DETIK`, paling lama 90). Retry
  otomatis SDK dimatikan, karena bawaannya bisa mengulang 4 kali dengan jeda sampai 60 detik.
- Kelompok dikirim mulai dari rekomendasi yang paling mendesak (perlu pesan, tenggat terdekat). Kalau waktu habis,
  rekomendasi terpenting sudah mendapat kalimat dari Gemini.
- Jawaban 429 (kuota habis atau terlalu banyak permintaan) menghentikan pengiriman kelompok berikutnya, supaya
  kuota tidak makin terkuras. Galat lain (jaringan, 5xx, JSON rusak) diulang sekali kalau sisa waktu masih lebih
  dari 10 detik.
- Kalimat yang sudah jadi disimpan di memori selama layanan menyala. Kalau owner menekan "Perbarui prediksi"
  dua kali di hari yang sama, Gemini tidak dipanggil ulang dan kuota hemat.
- Rekomendasi yang tidak mendapat kalimat dari Gemini tetap memakai templat, dan `peringatan` menyebut jumlah serta
  alasannya, misalnya: *"Penjelasan AI generatif dipakai untuk 120 dari 666 rekomendasi. Sisanya memakai
  penjelasan templat karena batas kuota Gemini sedang tercapai."* Prediksi tetap tersimpan, jadi kegagalan Gemini tidak
  pernah membuat halaman forecasting kosong.

**Data yang dikirim ke Gemini.** Hanya fakta di atas: angka, tanggal, dan musim. Kode produk, cabang, merek,
ukuran, harga, dan data pelanggan tidak dikirim (dites). Ini penting karena data di tier gratis Gemini API dipakai
Google untuk memperbaiki produknya.

**Setelan** (env container `asah-ai`):

| Env | Bawaan | Arti |
|---|---|---|
| `GEMINI_API_KEY` | kosong | kunci dari Google AI Studio. Kosong berarti fitur generatif mati dan semua penjelasan memakai templat |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | model Gemini |
| `GEMINI_BATAS_DETIK` | `45` | batas waktu semua panggilan Gemini per prediksi (5–90) |
| `GEMINI_UKURAN_KELOMPOK` | `120` | rekomendasi per panggilan (666 rekomendasi = 6 panggilan) |
| `GEMINI_PARALEL` | `6` | panggilan yang berjalan bersamaan |

**Pemilihan model dan hasil uji dengan Gemini sungguhan** (20 Des 2026, Colab, tier gratis, data DS lengkap 666
rekomendasi, pemeriksaan yang sama untuk semua model). Daftar model diambil dari model yang benar-benar tersedia untuk
kunci tim:

| Model | Kalimat Gemini yang lolos | Waktu 666 rekomendasi | Catatan |
|---|---|---|---|
| **`gemini-3.1-flash-lite`** (dipilih) | **666 dari 666, tiga kali berturut-turut** | 13–30 detik | kalimat paling ringkas (median 86–98 karakter) dan bervariasi |
| `gemini-3.5-flash-lite` | 625–666 dari 666 (93,8–100%) | 12–15 detik | kadang menulis tenggat "paling lambat 21 Des" (besok) untuk barang yang harus dipesan hari ini, ditolak pemeriksaan; kalimat lebih panjang dan hampir selalu dibuka "Musim hujan membuat…"; sekali dijawab 503 |
| `gemma-4-26b-a4b-it` | 12 dari 666 | lewat batas 45 detik | lambat, kuota per menit kecil, sebagian jawaban rusak |
| `gemini-3.8-flash` | 0 | – | server penuh (503 dan 504) di tier gratis saat diuji |
| `gemini-2.5-flash-lite` | 0 | – | ditolak 400: instruksi sistem tidak didukung di versi API yang dipakai SDK |

Waktu 3.1-flash-lite naik turun mengikuti beban server Gemini, tetapi masih di bawah batas 45 detik. Kalau lewat,
rekomendasi yang belum selesai memakai templat.

Prompt juga diperbaiki dari hasil uji. Pada prompt pertama (`penjelasan-v1`), 3.1-flash-lite mendapat 650–660 dari
666 (97,6–99,1%). Kalimat yang ditolak hampir semuanya karena tiga hal: laju "1 pcs tiap 3 minggu" diubah sendiri
menjadi "0,3 pcs per minggu", stok kosong dengan riwayat pendek tidak menyebut angkanya masih kasar, dan barang yang
tidak perlu dipesan hanya dijawab "Belum perlu pesan.". Ketiganya ditambahkan ke aturan dan contoh few-shot
(`penjelasan-v2`), lalu hasilnya menjadi 666 dari 666 pada tiga putaran berturut-turut.

Review FS pada PR #32 menemukan dua celah, dan keduanya sudah ditutup:

1. **Angka yang tertukar lolos.** Untuk stok 2 dan saran 6, kalimat *"Stok masih 6 pcs, pesan 2 pcs"* diterima,
   karena kedua angka memang ada di fakta. Percobaan pertama (`penjelasan-v3`) memeriksa angka setelah kata "stok"
   dan "pesan". Cara ini menolak contoh itu, tetapi masih bisa diakali (*"6 pcs stok tersisa, 2 pcs perlu
   dipesan"*) dan menolak kalimat yang benar (*"Stok kosong dengan penjualan 0,5 pcs per minggu"*), sehingga hanya
   611 dari 666 lolos. Sesuai usulan FS, `penjelasan-v4` memakai penanda angka. Gemini sempat ikut mengarang
   `{laku}` (546 dari 666), jadi penanda untuk fakta lain juga diterima. Hasil akhirnya **666 dari 666**: semua
   jumlah pesan (655) dan semua stok yang bukan nol (517) ditulis dengan penanda.
2. **Batas minimum tidak disebut.** Barang yang hampir tidak pernah laku bisa mendapat saran "pesan 1 pcs" tanpa
   alasan, karena jumlahnya ditentukan batas minimum. Sekarang `restock.py` menandai saran seperti ini, templat
   menyebut batasnya, dan fakta untuk Gemini berisi `batas_minimum`. Di data DS ada 4 rekomendasi seperti ini, dan
   keempatnya menyebut batas minimum, baik di templat maupun di kalimat Gemini.

Angka rekomendasi selalu sama persis dengan mode templat, dan perhitungan ulang dalam satu masa layanan tidak
memanggil Gemini lagi (cache).

Contoh kalimat yang lolos:

- *"Stok 5 pcs akan habis 28 Des dengan penjualan 4,3 pcs per minggu. Pesan 7 pcs hari ini."*
- *"Laku sekitar 0,5 pcs per minggu, stok 1 pcs habis 2 Jan. Pesan 2 pcs paling lambat 22 Des."*
- *"Ban ini laku sekitar 1 pcs tiap 3 minggu, stok sisa 1 pcs dan akan habis 6 Jan. Pesan 1 pcs paling lambat
  29 Des karena musim hujan buat penjualan ramai."*

Catatan jujur dari uji ini:

- Pada uji pertama dengan kelompok 60 (12 panggilan), menjalankan dua perhitungan berturut-turut dalam satu menit
  terkena 429 dari batas per menit tier gratis: hanya 240 dari 666 yang mendapat kalimat Gemini dan sisanya templat.
  Cadangan bekerja benar, tetapi karena itu kelompok diperbesar menjadi 120 (6 panggilan). Setelah itu tidak ada 429.
- Pemeriksaan menjamin angka, jumlah pesan, dan tenggat benar, tetapi tidak bisa menilai logika kalimat. Kadang Gemini
  mengaitkan musim hujan secara longgar, misalnya *"habis 7 Jan karena musim hujan"*. Kalimat seperti ini tetap benar
  angkanya, jadi dibiarkan.

### Integrasi dengan aplikasi BejoStock

**Alur di aplikasi.** Prediksi diperbarui saat pemilik menekan **Perbarui prediksi** di halaman Forecasting, atau
otomatis lewat jadwal mingguan `POST /api/forecasting/perbarui` (contoh crontab Senin pukul 02.00 WIB ada di README
aplikasi; jadwal ini dipasang di server tim).

```
halaman Forecasting / jadwal Senin
        │
        ▼
back-end Next.js ── ambil riwayat 52 minggu, stok, dan produk dari MySQL
        │
        ├── GET  /v1/kesehatan  ┐
        ├── GET  /v1/model      ├── layanan AI (container asah-ai) ──▶ Gemini API (hanya fakta angka)
        └── POST /v1/prediksi   ┘
        │
        ▼
validasi jawaban dengan Joi (jawaban-ai.ts), lalu simpan:
  model_forecast       versi model dan metrik (WAPE, MAPE, baseline)
  prediksi_mingguan    prediksi tiap minggu beserta batas bawah dan atas rentang 80%
  rekomendasi_restock  saran jumlah, tenggat, dan penjelasan_ai
        │
        ▼
halaman Forecasting: grafik, tabel rekomendasi, dan rincian dengan kotak "Penjelasan AI"
```

- Gemini dipanggil oleh layanan AI di server, tidak pernah dari browser. `GEMINI_API_KEY` hanya ada di env
  container `asah-ai`; aplikasi Next.js tidak membutuhkannya.
- Penjelasan disimpan bersama rekomendasinya di kolom `penjelasan_ai`, jadi riwayat hasil AI generatif tetap ada
  walau prediksi diperbarui minggu berikutnya.
- Di rincian rekomendasi, kotak **Penjelasan AI** diberi label *"Dibuat otomatis oleh AI"* dan catatan *"Ini saran,
  bukan keputusan. Cek lagi angka di atas sebelum memesan."*, supaya pemilik tahu kalimatnya dibuat mesin dan tetap
  memeriksa angkanya.

**Pesan yang dilihat pengguna.** Back-end (`src/features/forecasting/layanan-ai.ts`) mengubah setiap kegagalan
menjadi pesan berbahasa Indonesia, dan prediksi lama tetap tampil:

| Kejadian | Yang dilihat pemilik |
|---|---|
| Aplikasi baru tanpa penjualan (`422`, kode `belum_ada_penjualan` atau `riwayat_kosong`) | "Layanan AI menolak data prediksi. Alasan: Belum ada penjualan yang tercatat." |
| Data lain yang tidak bisa diproses (`400`/`422`) | "Layanan AI menolak data prediksi." |
| `AI_URL` atau `AI_API_KEY` belum diatur di aplikasi | "Alamat atau kunci layanan AI belum diatur." |
| Kunci layanan salah (`401`) | "Kunci layanan AI ditolak. Periksa AI_API_KEY." |
| Layanan galat (`500`) | "Layanan AI sedang bermasalah. Coba lagi nanti." |
| Layanan mati atau tidak terhubung | "Layanan AI tidak dapat dihubungi. Coba lagi nanti." |
| Layanan tidak menjawab dalam 120 detik | "Layanan AI tidak menjawab dalam 120 detik." |
| Jawaban tidak sesuai kontrak | "Jawaban layanan AI tidak sesuai kontrak. Prediksi lama tetap tersedia." |
| Gemini lambat, kuota habis, atau galat | tidak ada pesan galat: rekomendasi tetap tersimpan dengan penjelasan templat, dan alasannya dicatat di log back-end lewat `peringatan` |

Kegagalan Gemini sengaja tidak ditampilkan sebagai galat, karena angka rekomendasinya tetap benar dan pemilik tetap
mendapat penjelasan. Back-end hanya menerjemahkan kode galat yang dikenal (`pesanDitolak` di `jawaban-ai.ts`); teks
dari layanan tidak diteruskan ke pengguna.

**Uji menyeluruh** (Colab: MySQL 8, aplikasi Next.js dari branch ini, layanan AI, dan Gemini
sungguhan):

- Typecheck, lint, dan `npm test` aplikasi lulus (370 tes, termasuk tes MySQL). Build produksi lulus.
- Aplikasi baru tanpa penjualan: tombol **Perbarui prediksi** menampilkan *"Prediksi gagal diperbarui – Layanan AI
  menolak data prediksi."* dalam beberapa detik, tanpa merusak halaman. (Uji ini sebelum commit FS `5b560c2`;
  sekarang pesannya ditambah *"Alasan: Belum ada penjualan yang tercatat."*)
- Setelah 20 minggu transaksi uji: tombol yang sama selesai dalam 7 detik. 18 dari 18 rekomendasi di tabel
  `rekomendasi_restock` berisi kalimat Gemini, dan kotak **Penjelasan AI** di rincian rekomendasi menampilkannya.
- Pemicu jadwal (`/api/forecasting/perbarui`) menjawab 200 dalam 1–2 detik karena kalimat diambil dari cache, dan
  kunci jadwal yang salah ditolak 401.
- Tanggal habis di penjelasan sama dengan kartu **Perkiraan habis** di halaman (keduanya memakai
  hari ini + floor(stok / laju harian)).

### REST API

**Kesepakatan kontrak dengan FS.** Kontrak ditulis lebih dulu oleh FS (Andrew) sebagai usulan v1 di
`KONTRAK-API-AI.md` (11 Des 2026), lalu layanan ini dibangun mengikuti kontrak itu: alamat, format permintaan dan
jawaban, header kunci, dan kode galat. Poin yang masih terbuka dijawab AE di kontrak yang sama:

1. Horizon 12 minggu dan rentang 80% dipakai apa adanya.
2. Tempat melatih model: pemilihan model dan setelan dilakukan terpisah lewat backtest, dan `versi_model` tetap
   selama satu rilis. Laju jual tiap ban dihitung ulang dari riwayat di setiap permintaan karena ringan
   (0,5–1,1 detik dengan 1 vCPU).
3. Isi `penjelasan`: disepakati tim 20 Des 2026 ditulis Gemini API dengan templat sebagai cadangan. Bentuk jawaban
   tidak berubah.

Kecocokan dengan kontrak diuji dua kali: oleh tes otomatis di repo ini, dan dengan validator Joi milik back-end
(`jawaban-ai.ts`) dalam 5 skenario data.

Kontraknya ada di `KONTRAK-API-AI.md`. Semua alamat membutuhkan header `X-Api-Key` yang isinya sama dengan env
`AI_API_KEY`. Ini kunci bersama antara back-end dan layanan ini, bukan kunci API layanan AI pihak luar.

| Metode | Alamat | Kegunaan |
|---|---|---|
| `GET` | `/v1/kesehatan` | cek layanan hidup, beserta versi model terpasang |
| `POST` | `/v1/prediksi` | menghitung prediksi mingguan dan rekomendasi restock |
| `GET` | `/v1/model` | info model terpasang dan metrik evaluasinya, tersedia sejak container menyala |
| `GET` | `/docs` | dokumentasi Swagger yang bisa langsung dicoba: tekan **Authorize**, isi kunci, lalu **Try it out**. Hanya ada kalau env `AI_DOKUMENTASI=1`, karena halaman ini dan `/openapi.json` tidak meminta kunci. Nyalakan di lokal saja |

Kode galat selalu berbentuk `{"galat": {"kode": "...", "pesan": "..."}}`:

| Status | Kode | Arti |
|---|---|---|
| 400 | `format_salah` | bentuk JSON atau tipe data salah |
| 401 | `kunci_salah` | `X-Api-Key` tidak ada atau salah |
| 422 | `stok_ganda`, `riwayat_ganda`, `bukan_senin`, `riwayat_kosong`, `stok_kosong`, `belum_ada_penjualan` | isi data tidak bisa diproses |
| 500 | `galat_layanan` | galat tak terduga di layanan |

**Catatan untuk back-end:**

- `versi_model` sama di ketiga alamat selama satu rilis, misalnya `poisson-20261218`. Urutan kesehatan → model →
  prediksi yang dipakai back-end sudah diuji dengan validator `jawaban-ai.ts`.
- Minggu kosong ditulis `0`, sesuai kontrak. Minggu awal yang seluruh tokonya nol dianggap belum ada data
  (lihat preprocessing langkah 6).
- Metrik di `GET /v1/model` selalu berupa angka.
- `prediksi_kebutuhan` adalah kebutuhan selama lead time, sesuai kontrak, bukan prediksi 4 minggu.
- Layanan tidak menyimpan status, jadi boleh dijalankan lebih dari satu proses.
- Pesanan yang sudah dikirim tetapi belum datang belum ada di kontrak. Untuk ban dengan lead time lebih dari 7 hari,
  saran yang sama bisa muncul dua kali.
- Dengan Gemini aktif, `POST /v1/prediksi` bisa memakan waktu sampai sekitar 50 detik (batas Gemini 45 detik
  ditambah hitungan model), masih di bawah batas tunggu back-end 120 detik. Bentuk jawaban tidak berubah.

### Menjalankan

Semua perintah dijalankan dari folder `ai/`. Dengan [uv](https://docs.astral.sh/uv/):

```bash
uv sync
AI_API_KEY=kunci-lokal AI_DOKUMENTASI=1 GEMINI_API_KEY=kunci-gemini uv run uvicorn --factory asah_ai.api:buat_app --port 8000
```

Dengan Docker (container mendengarkan di port 8000; port dibuka hanya untuk 127.0.0.1 supaya tidak terbuka ke
jaringan, back-end di jaringan Docker memakai `http://asah-ai:8000`):

```bash
docker build -t asah-ai .
docker run --rm -p 127.0.0.1:8000:8000 -e AI_API_KEY=kunci-lokal -e GEMINI_API_KEY=kunci-gemini asah-ai
```

`GEMINI_API_KEY` dibuat gratis di [Google AI Studio](https://aistudio.google.com/apikey). Tanpa kunci ini layanan
tetap jalan dan semua penjelasan memakai templat. Seperti `AI_API_KEY`, kunci ini hanya diisi di env server dan
tidak boleh masuk GitHub.

Kunci untuk server dibuat dengan `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`, lalu
dibagikan ke back-end secara pribadi. Jangan simpan kunci ini di GitHub. Layanan menolak menyala kalau
`AI_API_KEY` kosong.

Contoh permintaan memakai `contoh/permintaan_kecil.json`, yang berisi data karangan tanpa data toko:

```bash
curl -H "X-Api-Key: kunci-lokal" -H "Content-Type: application/json" \
  --data-binary @contoh/permintaan_kecil.json http://localhost:8000/v1/prediksi
curl -H "X-Api-Key: kunci-lokal" http://localhost:8000/v1/model
```

Uji di container dengan batas 1 vCPU dan data lengkap (666 pasangan × 52 minggu): status healthy, jawaban dalam
0,5–1,1 detik, memori 140–280 MB (batas container yang dicoba 512 MB).

**Pengembangan:**

```bash
uv run pytest                                                # 175 tes, tanpa memanggil Gemini sungguhan
uv run python -m asah_ai.backtest --data ../data --keluar laporan  # 5–11 menit, juga memperbarui versi model
```

Di macOS, LightGBM (hanya untuk backtest, tidak ikut ke image) butuh `brew install libomp`.

### Batasan

- Jumlah penjualan di data latih asli, tetapi tanggal dan kode cabangnya dibuat tim DS. Artinya pola mingguan,
  pola musim, dan pembagian per cabang belum tentu sama dengan transaksi sebenarnya. Hasil backtest menunjukkan
  model mana yang paling cocok untuk data ini, tetapi perlu diuji ulang setelah aplikasi mengumpulkan 12–26 minggu
  transaksi sungguhan.
- Riwayat baru 52 minggu, jadi musim ramai baru terlihat satu kali. Asumsi Nov–Mar perlu dipastikan ke pemilik
  toko. Asumsi ini bisa diubah di `BULAN_RAMAI` (`asah_ai/model.py`).
- Penjualan yang hilang karena stok kosong tidak tercatat. Untuk ban yang sering kosong, prediksinya cenderung
  terlalu rendah.
- WAPE mingguan sekitar 48% terdengar besar, tetapi wajar untuk barang yang separuh minggunya tidak laku.
  Kesalahan jumlah 12 minggu, yang dipakai untuk memesan barang, sekitar 16%.
- Data aplikasi dimulai dari nol. Di bulan-bulan pertama prediksi lebih kasar, dan faktor musim memakai rasio
  dari data DS sampai kedua musim terlihat di data aplikasi.
- Karena back-end mengisi minggu kosong dengan 0, produk baru yang ditambahkan setelah toko mulai mencatat tidak
  bisa dibedakan dari produk yang tidak laku. Prediksinya ditarik ke rata-rata dan baru menyesuaikan setelah
  beberapa minggu.
- Tidak ada efek Lebaran atau hari libur yang terlihat di data, jadi model tidak memakainya.
- Pesanan yang masih dalam perjalanan belum ikut dihitung (lihat catatan untuk back-end).
- Penjelasan ditulis saat prediksi dihitung (biasanya Senin), sedangkan kartu **Perkiraan habis** di halaman dihitung
  ulang dengan stok terbaru setiap kali dibuka. Kalau stok berubah di tengah minggu, tanggal di penjelasan bisa
  berbeda dari kartu sampai prediksi diperbarui.
- Kualitas kalimat Gemini tidak bisa dijamin 100%. Pemeriksaan dibuat ketat, jadi kalimat yang ragu-ragu lebih baik
  diganti templat daripada menampilkan angka yang salah. Akibatnya sebagian rekomendasi bisa tetap memakai templat.
- Tier gratis Gemini punya batas permintaan per menit dan per hari, dan datanya dipakai Google. Karena itu yang
  dikirim hanya angka tanpa identitas produk. Kalau toko ingin data tidak dipakai Google, aktifkan billing
  (tier berbayar).

### Library dan sumber

| Item | Kegunaan | Sumber |
|---|---|---|
| Data penjualan Bejo Ban | data riwayat, stok, dan produk | tim Data Science A26-CS233 (data primer dari toko) |
| Folder model tim | model terpilih, notebook Colab, dan model pembanding DS | https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m |
| FastAPI | REST API dan dokumentasi Swagger | https://fastapi.tiangolo.com |
| Pydantic | validasi format permintaan | https://docs.pydantic.dev |
| Uvicorn | server ASGI | https://www.uvicorn.org |
| NumPy | perhitungan model | https://numpy.org |
| pandas | menyusun riwayat mingguan | https://pandas.pydata.org |
| SciPy | kuantil Poisson dan Binomial Negatif | https://scipy.org |
| Gemini API (`gemini-3.1-flash-lite`) | AI generatif untuk `penjelasan` rekomendasi | https://ai.google.dev/gemini-api/docs |
| google-genai | SDK Python resmi Gemini API | https://pypi.org/project/google-genai |
| LightGBM | kandidat pembanding (hanya backtest) | https://lightgbm.readthedocs.io |
| statsmodels (SARIMAX), Prophet | meniru metode DS sebagai kandidat pembanding (hanya backtest) | https://www.statsmodels.org, https://facebook.github.io/prophet |
| Notebook dan `model_output/` tim DS | metode pembanding SARIMA, Prophet, LightGBM total + porsi | repo `muchammadwr/capstone-project-bejoban` |
| Notebook Wildan (`notebook-wildan`) dan notebook Hanidura (`prediksi_stok.ipynb`, `model_prediksi_stok_hybrid-v2.ipynb`) | model pembanding dari anggota tim DS, diuji ulang dengan cara uji layanan | repo `muchammadwr/capstone-project-bejoban` dan notebook Colab Hanidura (dibagikan di tim, tidak disalin ke repo ini) |
| scikit-learn | tidak dipanggil langsung; di macOS menyediakan libomp untuk LightGBM (hanya backtest) | https://scikit-learn.org |
| pytest, HTTPX | pengujian | https://docs.pytest.org, https://www.python-httpx.org |
| uv | pengelola paket dan lockfile | https://docs.astral.sh/uv |
| Docker image `python:3.12-slim` | dasar container | https://hub.docker.com/_/python |
| Metode SBA | kandidat pembanding | Syntetos, A. A. & Boylan, J. E. (2005). The accuracy of intermittent demand estimates. *International Journal of Forecasting*, 21(2), 303–314. |
| WAPE, backtest bergulir | cara evaluasi | Hyndman, R. J. & Athanasopoulos, G. *Forecasting: Principles and Practice* (3rd ed.), https://otexts.com/fpp3 |

### Struktur folder `ai/`

```
ai/
├── asah_ai/
│   ├── api.py         alamat HTTP, kunci, format galat, Swagger
│   ├── layanan.py     validasi dan preprocessing permintaan, menyusun jawaban
│   ├── peramalan.py   prediksi, rentang 80%, metrik langsung
│   ├── restock.py     rekomendasi restock dan penjelasan templat
│   ├── generatif.py   penjelasan dari Gemini: prompt, pemeriksaan kalimat, batas waktu, cadangan templat
│   ├── model.py       semua kandidat model dan pemilihan setelan
│   ├── info_model.py  membaca versi dan metrik model terpasang
│   ├── model_terpasang.json  versi dan metrik dari backtest terakhir (dibuat otomatis)
│   ├── data.py        membaca CSV untuk backtest
│   └── backtest.py    perbandingan model, menulis laporan/ dan model_terpasang.json
├── laporan/           hasil_backtest.md dan .csv (dibuat otomatis)
├── contoh/            contoh permintaan tanpa data toko
├── tests/             175 tes
├── Dockerfile
└── pyproject.toml, uv.lock
```

## Skema database

Skema ada di `prisma/schema.prisma` dengan 20 tabel dari ERD "Logical Database Draf 2" di Figma,
ditambah `model_forecast` dan `prediksi_mingguan` dari migration `20261203025353_forecasting_dasar_hitung`:
cabang, pengguna, kategori, produk, stok_cabang, barang_masuk, detail_barang_masuk, batch_stok,
buku_stok, transaksi, detail_transaksi, pengajuan_harga, riwayat_harga, peringatan_stok, stok_opname,
detail_opname, transfer_stok, rekomendasi_restock, log_aktivitas, kalender.

- Uang memakai `DECIMAL(12,0)` (rupiah tanpa sen), waktu disimpan UTC.
- Harga jual mengikuti batch (FIFO). Penjualan mengurangi `batch_stok.sisa` dari batch tertua, dan
  `stok_cabang.jumlah` harus sama dengan total sisa batch di cabang itu.
- Constraint `CHECK (sisa >= 0)` ditulis langsung di migration awal karena Prisma belum mendukung CHECK.
- Migration `20261203025353_forecasting_dasar_hitung` menambah tabel `model_forecast` dan
  `prediksi_mingguan`, serta kolom dasar hitung di `rekomendasi_restock` (`model_id`, `rata_mingguan`,
  `lead_time_hari`, `safety_stock`, `dibuat`, `diperbarui`). Semua kolom baru boleh kosong, jadi data
  lama tidak rusak. Layanan AI di `ai/` mengisi struktur ini sesuai `KONTRAK-API-AI.md` tanpa migration tambahan.
- Migration `20261217125640_pengguna_nama` menambah kolom `pengguna.nama` VARCHAR(60) yang boleh kosong.
  Seed mengisi nama fiktif untuk tiga akun uji tanpa menimpa nama yang sudah ada.
- Seed hanya berisi data contoh buatan (dua cabang, produk fiktif, tiga akun uji, penjualan dan
  prediksi contoh).

## Keputusan tim

- [26 Okt] Next.js fullstack, Tailwind, MySQL. Fitur dibagi rata ke tiga FS. Database lewat migration di GitHub.
- [4 Nov] Harga jual per batch tanggal masuk (FIFO): stok lama tetap harga lama, batch baru memakai harga baru. Ubah harga batch butuh persetujuan owner.
- [4 Nov] Diskon add-on per nota: transaksi tetap jalan, owner menerima notifikasi untuk ditinjau. Fitur forecasting ditetapkan DS dan AE sebelum FS mengunci struktur data.
- Tanpa API AI eksternal untuk model prediksi (arahan AMA 23 Okt). Model dilatih sendiri oleh tim.
- [20 Des] Penjelasan rekomendasi restock memakai Gemini API, sesuai main quest Gen AI (fitur generatif dengan
  API proprietary). Gemini hanya merangkai angka model menjadi kalimat; kalau gagal, dipakai templat.
- Peran: DS membersihkan dan menganalisis data, AE mengolah model.

Hal yang belum diputuskan dan perlu disepakati tim ada di bagian berikut.

## Perlu diputuskan tim

1. Kasir sekarang memakai diskon per nota dengan pilihan persentase atau nominal rupiah, lalu masuk tinjauan owner. Selaraskan papan Draf 2 yang masih menggambarkan pengajuan diskon per item sebelum transaksi.
2. Database: ERD di Figma ditulis untuk PostgreSQL (`timestamptz`, `jsonb`, `uuid`), sedangkan keputusan 26 Okt adalah MySQL. Repo ini memakai MySQL, jadi tipe disesuaikan.
3. Satuan produk (karton, lusin, pcs) ada di rancangan Aira tetapi belum ada di ERD. Perlu tabel satuan atau konversi sebelum fitur produk dikerjakan.
4. Realtime: papan Draf 2 menyebut Socket.IO, repo ini memakai Server-Sent Events (satu arah, tanpa paket tambahan). Keduanya butuh server yang berjalan terus, jadi tetap perlu VPS, bukan Vercel serverless.
5. Granularitas, level, dan horizon prediksi, serta target akurasi final. AE sudah memakai usulan ini di layanan `ai/`: mingguan per produk per cabang, horizon 12 minggu, rentang 80 persen, dan akurasi WAPE dibanding rata-rata bergerak 4 minggu (hasil backtest 47,7% lawan 51,8%, rinciannya di [Layanan AI](#layanan-ai-prediksi-dan-restock)). Cara model menulis ke `prediksi_mingguan` dan `rekomendasi_restock` lewat API ada di [KONTRAK-API-AI.md](KONTRAK-API-AI.md), dan poin terbukanya sudah dijawab AE. Tinggal konfirmasi DS.
8. Dashboard owner (`/dashboard`, UC-09) menggunakan rekap laporan untuk penjualan dan mutasi per cabang. Rincian prediksi dan tindakan restock tersedia di `/forecasting`.
9. Pengelolaan pengguna sudah ada di `/pengguna` (owner) dan `/akun` (ganti sandi sendiri). Sandi minimal 8 karakter untuk akun baru dan sandi baru; form masuk tidak membatasi panjang supaya akun lama tetap bisa masuk.
10. Masuk memakai username karena tabel `pengguna` tidak punya kolom email, sedangkan Figma menulis email.
6. Pembagian area Aira dan Susanta di atas.
7. Kasir memakai nomor TRX per cabang/hari WIB, diskon dibulatkan ke rupiah terdekat (setengah ke atas), dan void mengembalikan stok ke batch asal tanpa mengganti harga atau tanggal batch. Nota susulan hanya untuk penjualan yang belum tercatat; stok dikurangi saat input dari sisa batch yang sudah masuk pada waktu penjualan asli. Harga batch/jasa saat input perlu dicocokkan dengan nota asli. Persetujuan transfer stok masih perlu disepakati.
