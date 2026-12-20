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
ai/                   layanan AI (FastAPI, Python): prediksi mingguan dan rekomendasi restock, lihat ai/README.md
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
alasannya di `peringatan`. Cara menjalankan, perbandingan model, dan hasil uji ada di [`ai/README.md`](ai/README.md).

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
5. Granularitas, level, dan horizon prediksi, serta target akurasi final. AE sudah memakai usulan ini di layanan `ai/`: mingguan per produk per cabang, horizon 12 minggu, rentang 80 persen, dan akurasi WAPE dibanding rata-rata bergerak 4 minggu (hasil backtest 47,7% lawan 51,8%, rinciannya di [ai/README.md](ai/README.md)). Cara model menulis ke `prediksi_mingguan` dan `rekomendasi_restock` lewat API ada di [KONTRAK-API-AI.md](KONTRAK-API-AI.md), dan poin terbukanya sudah dijawab AE. Tinggal konfirmasi DS.
8. Dashboard owner (`/dashboard`, UC-09) menggunakan rekap laporan untuk penjualan dan mutasi per cabang. Rincian prediksi dan tindakan restock tersedia di `/forecasting`.
9. Pengelolaan pengguna sudah ada di `/pengguna` (owner) dan `/akun` (ganti sandi sendiri). Sandi minimal 8 karakter untuk akun baru dan sandi baru; form masuk tidak membatasi panjang supaya akun lama tetap bisa masuk.
10. Masuk memakai username karena tabel `pengguna` tidak punya kolom email, sedangkan Figma menulis email.
6. Pembagian area Aira dan Susanta di atas.
7. Kasir memakai nomor TRX per cabang/hari WIB, diskon dibulatkan ke rupiah terdekat (setengah ke atas), dan void mengembalikan stok ke batch asal tanpa mengganti harga atau tanggal batch. Nota susulan hanya untuk penjualan yang belum tercatat; stok dikurangi saat input dari sisa batch yang sudah masuk pada waktu penjualan asli. Harga batch/jasa saat input perlu dicocokkan dengan nota asli. Persetujuan transfer stok masih perlu disepakati.
