<div align="center">

<img src=".github/readme/logo.svg" alt="BejoStock" height="92">

### Kasir, stok multi-cabang, dan prediksi restock berbasis AI untuk toko ban Bejo Ban

Toko Utama Kota Batu · Cabang Karanglo · Capstone Program Asah 2026 · Tim **A26-CS233**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com)
<br>
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-REST_API-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Gemini](https://img.shields.io/badge/Gemini_API-3.1_flash--lite-8E75B2?logo=googlegemini&logoColor=white)](https://ai.google.dev)
[![Docker](https://img.shields.io/badge/Docker-container-2496ED?logo=docker&logoColor=white)](https://www.docker.com)
[![Lisensi MIT](https://img.shields.io/badge/lisensi-MIT-green)](LICENSE)

[Fitur](#fitur-utama) · [Tangkapan layar](#tangkapan-layar) · [Arsitektur](#arsitektur) · [Mulai cepat](#mulai-cepat) · [Layanan AI](#layanan-ai-prediksi-dan-restock) · [Tim](#tim)

</div>

<br>

<p align="center"><img src=".github/readme/04-forecasting.png" alt="Halaman forecasting dan rekomendasi restock BejoStock" width="900"></p>

## Coba aplikasi yang sudah online

BejoStock sudah berjalan di server produksi: **https://stok.bejoban.com**

Akun contoh untuk penilaian (data di dalamnya data contoh):

| Akun | Peran | Sandi |
|---|---|---|
| `owner.contoh` | Owner, semua cabang | `BejoStock-Asah2026` |
| `admin.batu.contoh` | Admin Toko Utama Kota Batu | `BejoStock-Asah2026` |
| `admin.karanglo.contoh` | Admin Cabang Karanglo | `BejoStock-Asah2026` |

Sandi ini dipakai khusus untuk penilaian dan akan diganti setelah penilaian selesai. Jangan memakai sandi yang sama
untuk akun lain.

## Daftar isi

1. [Tentang BejoStock](#tentang-bejostock)
2. [Fitur utama](#fitur-utama)
3. [Tangkapan layar](#tangkapan-layar)
4. [Arsitektur](#arsitektur)
5. [Tech stack](#tech-stack)
6. [Mulai cepat](#mulai-cepat)
7. [Struktur repositori](#struktur-repositori)
8. [Panduan pengembang](#panduan-pengembang)
9. [Layanan AI: prediksi dan restock](#layanan-ai-prediksi-dan-restock)
10. [Skema database](#skema-database)
11. [Keputusan tim](#keputusan-tim)
12. [Perlu diputuskan tim](#perlu-diputuskan-tim)
13. [Tim](#tim)
14. [Lisensi](#lisensi)

## Tentang BejoStock

**Bejo Ban** adalah toko ban dengan dua cabang: Toko Utama Kota Batu (`BTU`) dan Karanglo (`KRG`). Sebelum
BejoStock, stok dicatat terpisah per cabang dan keputusan memesan ulang dibuat dari perkiraan pemilik. Akibatnya
ban laris sering kosong, sementara ban yang jarang laku menumpuk di gudang.

BejoStock menyatukan semuanya dalam satu aplikasi web:

| Untuk | Yang didapat |
|---|---|
| **Kasir dan admin cabang** | Kasir barang dan jasa, stok kedua cabang yang berubah langsung, barang masuk, opname, dan pengajuan harga |
| **Pemilik (owner)** | Dashboard, laporan penjualan dan mutasi stok, tinjauan diskon dan void, log aktivitas, dan **prediksi penjualan beserta saran restock dari AI** |

> [!NOTE]
> Semua data di aplikasi pengembangan adalah **data contoh buatan** dari seed, bukan data asli toko. Layanan AI
> dilatih dari data semi-sintetis tim Data Science (lihat [Data](#data)).

## Fitur utama

| Fitur | Halaman | Ringkasan | Peran |
|---|---|---|---|
| **Masuk dan hak akses** | `/masuk` | Login per peran (owner, admin Toko Utama, admin Karanglo), sesi multi-perangkat, hak akses diperiksa di server | Semua |
| **Kelola pengguna** | `/pengguna`, `/akun` | Tambah akun, ubah nama, peran, dan cabang, nonaktifkan akun; setiap orang mengganti sandinya sendiri | Owner, semua |
| **Stok lintas cabang real-time** | `/stok` | Satu tabel stok dua cabang yang berubah sendiri lewat Server-Sent Events, dengan rincian batch FIFO | Semua |
| **Kasir dan transaksi** | `/kasir` | Penjualan barang dan jasa, stok berkurang FIFO, diskon per nota, void, nota susulan, riwayat dan ekspor CSV | Semua |
| **Barang masuk dan batch** | `/barang-masuk` | Penerimaan barang membentuk batch FIFO per produk per cabang dengan harga beli dan jual | Semua |
| **Persetujuan harga dan diskon** | `/harga` | Admin mengajukan harga atau diskon, owner meninjau diskon dan void | Semua, owner |
| **Stok opname** | `/opname` | Hitung fisik dengan alasan selisih, alur draf sampai final | Semua |
| **Peringatan stok** | `/peringatan` | Batas minimum per cabang diatur owner, peringatan muncul saat stok menyentuhnya | Semua, owner |
| **Produk dan kategori** | `/produk`, `/kategori` | Master produk, satuan, dan kategori; kategori jasa tidak memakai stok | Owner |
| **Dashboard owner** | `/dashboard` | Rekap penjualan dan pergerakan stok per cabang, tren 7 hari, ringkasan restock | Owner |
| **Laporan dan rekap** | `/laporan` | Rekap penjualan harian dan bulanan serta mutasi barang, dengan filter tanggal WIB dan cabang | Owner |
| **Log aktivitas** | `/log` | Aktivitas pengguna dan galat HTTP, dengan filter dan rincian perubahan | Owner |
| **Forecasting dan restock (AI)** | `/forecasting` | Prediksi penjualan 12 minggu per ban per cabang, saran jumlah dan tenggat pesan, penjelasan dari Gemini | Owner |

<details>
<summary><b>Rincian aturan kasir, laporan, dan log</b></summary>

**Kasir**

- Kasir mencari barang per cabang dan jasa, menghitung keranjang, menyimpan nota, dan mengurangi stok barang
  secara FIFO. Harga jasa memakai harga acuan master dan tidak mengurangi stok.
- Riwayat dan detail nota ada di `/kasir/transaksi`. Admin hanya melihat transaksi cabangnya, owner semua cabang.
- **Diskon per nota** bisa berupa persentase atau nominal rupiah, wajib dengan alasan.
- **Void** membatalkan seluruh nota dan mengembalikan stok ke batch asal. Void memuat batch aktif dan batch asal
  nota, tanpa ikut memuat semua batch historis kosong.
- Diskon dan void dicatat ke antrean tinjauan owner.
- **Ekspor CSV** riwayat dengan filter tanggal WIB, cabang, dan status.
- **Nota manual/susulan** menyimpan referensi asli, waktu penjualan, alasan, dan waktu pencatatan, lalu mengurangi
  stok dan masuk tinjauan owner. Batasnya paling lama 30 hari ke belakang dan tidak boleh di masa depan, diterapkan
  di form dan API.
- Kunci transaksi tetap bisa dibuat lewat Web Crypto saat aplikasi dibuka melalui HTTP atau IP lokal yang tidak
  menyediakan `crypto.randomUUID()`.
- Halaman nota yang tidak ditemukan memakai pesan yang sama untuk nota yang tidak ada dan nota di luar akses cabang.

**Laporan**

- Total penjualan berasal dari nota selesai setelah diskon; nota void dikecualikan.
- Mutasi mengikuti waktu buku stok, sedangkan nota susulan mengikuti waktu penjualan asli.

**Log aktivitas**

- Filter tanggal WIB, pengguna, dan jenis aktivitas, serta rincian perubahan.
- Galat HTTP ikut tercatat (lihat [Pencatatan galat HTTP](#pencatatan-galat-http)).

**Catatan per fitur** (di `resume_progress/susanta/`)

| Topik | Berkas |
|---|---|
| Format CSV dan batas nota susulan | [`4-ekspor-susulan.md`](resume_progress/susanta/4-ekspor-susulan.md) |
| Rincian dan batas laporan | [`5-laporan-rekap.md`](resume_progress/susanta/5-laporan-rekap.md) |
| Penggunaan dan batas log aktivitas | [`6-log-aktivitas.md`](resume_progress/susanta/6-log-aktivitas.md) |
| Integrasi, konfigurasi transaksi stok, dan checklist review | [`7-integrasi-review.md`](resume_progress/susanta/7-integrasi-review.md) |
| Status catatan audit PR #13 | [`9-nota-404-void-batch.md`](resume_progress/susanta/9-nota-404-void-batch.md) |

</details>

## Tangkapan layar

Diambil dari aplikasi yang berjalan dengan data contoh seed dan layanan AI sungguhan.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/02-dashboard.png" alt="Dashboard owner"><p align="center"><b>Dashboard owner</b><br>Rekap penjualan, stok, dan restock per cabang</p></td>
    <td width="50%"><img src=".github/readme/03-stok.png" alt="Stok lintas cabang"><p align="center"><b>Stok lintas cabang</b><br>Berubah langsung setiap ada transaksi</p></td>
  </tr>
  <tr>
    <td><img src=".github/readme/12-kasir-keranjang.png" alt="Kasir"><p align="center"><b>Kasir</b><br>Barang dan jasa, harga batch FIFO</p></td>
    <td><img src=".github/readme/05-rincian-restock.png" alt="Rincian rekomendasi restock dengan penjelasan AI"><p align="center"><b>Rincian restock</b><br>Dasar hitung dan penjelasan dari Gemini</p></td>
  </tr>
  <tr>
    <td><img src=".github/readme/06-laporan.png" alt="Laporan dan rekap"><p align="center"><b>Laporan dan rekap</b><br>Penjualan harian, bulanan, dan mutasi barang</p></td>
    <td><img src=".github/readme/08-log.png" alt="Log aktivitas"><p align="center"><b>Log aktivitas</b><br>Aktivitas pengguna dan galat HTTP</p></td>
  </tr>
  <tr>
    <td><img src=".github/readme/10-produk.png" alt="Master produk"><p align="center"><b>Master produk</b><br>Harga acuan, stok per cabang, dan status menipis</p></td>
    <td><img src=".github/readme/16-swagger.png" alt="Swagger layanan AI"><p align="center"><b>Swagger layanan AI</b><br>REST API FastAPI yang bisa dicoba</p></td>
  </tr>
</table>

<details>
<summary><b>Tampilan HP dan halaman masuk</b></summary>
<br>
<p align="center">
  <img src=".github/readme/01-masuk.png" alt="Halaman masuk" width="560">
  &nbsp;
  <img src=".github/readme/14-hp-kasir.png" alt="Kasir di HP" width="200">
  &nbsp;
  <img src=".github/readme/15-hp-stok.png" alt="Stok di HP" width="200">
</p>
</details>

## Arsitektur

```mermaid
flowchart LR
    U["Browser<br>owner dan admin cabang"] -->|HTTPS| N
    subgraph APP["Aplikasi Next.js 16"]
        N["App Router<br>halaman dan server action"]
        API["Route API<br>SSE stok, ekspor CSV, v1"]
    end
    N --> DB[("MySQL 8<br>Prisma 7")]
    API --> DB
    API -.->|Server-Sent Events| U
    N -->|"X-Api-Key<br>POST /v1/prediksi"| AI["Layanan AI<br>FastAPI, container asah-ai"]
    CRON["Jadwal Senin 02.00 WIB"] -->|"X-Jadwal-Kunci"| API
    API --> AI
    AI -->|"hanya fakta angka"| G["Gemini API<br>gemini-3.1-flash-lite"]
```

- **Satu sumber data.** Semua perubahan stok (kasir, barang masuk, opname, transfer) lewat satu modul mutasi yang
  menulis `buku_stok`, lalu disiarkan ke semua layar lewat SSE.
- **Layanan AI terpisah.** Back-end mengirim riwayat 52 minggu, stok, dan produk ke layanan AI, memeriksa
  jawabannya dengan Joi, lalu menyimpan hasilnya. Halaman tetap menampilkan hasil terakhir kalau layanan mati.
- **Gemini hanya menulis kalimat.** Angka prediksi dan restock dihitung model; Gemini merangkainya menjadi
  penjelasan, dengan templat sebagai cadangan.

## Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,prisma,mysql,nodejs,python,fastapi,docker&theme=light" alt="Logo tech stack" height="48">
</p>

| Lapisan | Teknologi | Kegunaan |
|---|---|---|
| Front-end | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts | halaman, komponen, grafik |
| Back-end | Next.js server action dan route API, Joi, Server-Sent Events | logika bisnis, validasi, real-time |
| Database | MySQL 8, Prisma 7 (migration di Git) | data toko dan riwayat stok |
| Layanan AI | Python 3.12, FastAPI, Uvicorn, Pydantic, NumPy, pandas, SciPy | model Poisson musiman dan REST API |
| AI generatif | Gemini API (`gemini-3.1-flash-lite`), SDK `google-genai` | penjelasan rekomendasi restock |
| Riset model | LightGBM, statsmodels, Prophet, scikit-learn, Google Colab | model pembanding dan backtest |
| Pengujian | `node:test` (`npm test`), pytest, HTTPX | tes aplikasi dan layanan AI |
| Infrastruktur | Docker, Docker Compose, uv | MySQL lokal, container layanan AI, lockfile Python |

## Mulai cepat

**Prasyarat:** Node.js 20.9 atau lebih baru, dan MySQL 8 (boleh memakai Docker bawaan repo).

**1. Ambil kode dan pasang paket**

```bash
git clone https://github.com/kimhan25/capstone-asah.git
cd capstone-asah
npm install
cp .env.example .env
```

**2. Isi `.env`**

| Variabel | Isi |
|---|---|
| `SEED_PASSWORD` | sandi pilihanmu untuk akun uji |
| `SESSION_SECRET` | string acak minimal 32 karakter (perintah pembuatnya ada di `.env.example`) |
| `DATABASE_URL` | bawaannya sudah cocok dengan `docker-compose.yml` |

**3. Nyalakan MySQL, terapkan migration, isi data contoh, lalu jalankan**

```bash
docker compose up -d mysql   # lewati kalau memakai MySQL sendiri
npm run db:migrate
npm run db:seed
npm run dev
```

> [!IMPORTANT]
> Kalau memakai MySQL sendiri, akunnya harus berhak membuat database, karena `prisma migrate dev` memakai database
> bayangan.

**4. Buka aplikasi**

- `http://localhost:3000/masuk` untuk masuk, dan `http://localhost:3000/style` untuk panduan gaya.
- Buka lewat `localhost`, bukan `127.0.0.1`. Next.js dev memblokir sumber daya dari origin lain, sehingga halaman
  tampil tetapi tombol tidak berfungsi.

**Akun uji dari seed** (sandi sama dengan `SEED_PASSWORD`):

| Akun | Peran |
|---|---|
| `owner.contoh` | Owner, semua cabang |
| `admin.batu.contoh` | Admin Toko Utama Kota Batu |
| `admin.karanglo.contoh` | Admin Cabang Karanglo |

**Mencoba prediksi tanpa layanan AI asli:** jalankan tiruan di terminal lain dengan
`npx tsx scripts/layanan-ai-tiruan.ts` (port `AI_TIRUAN_PORT`, bawaan 8021). Langkah lengkapnya ada di
[Memperbarui prediksi lewat layanan AI](#memperbarui-prediksi-lewat-layanan-ai).

> [!TIP]
> Setelah mengambil perubahan dari `main` yang membawa migration baru (misalnya `20261214150000_nota_susulan` atau
> `20261220113000_galat_http`), jalankan `npm run db:generate` dan `npm run db:deploy`. Migration ini tidak
> menghapus data lama.

### Skrip npm

| Skrip | Fungsi |
|---|---|
| `npm run dev` | server pengembangan |
| `npm run build` | build produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | cek tipe TypeScript |
| `npm test` | tes unit (hak akses, FIFO, batas percobaan masuk, hitungan forecasting, penjaga halaman) |
| `npm run simulasi:stok` | ubah stok contoh dari terminal untuk mencoba tampilan real-time |
| `npm run db:migrate` | `prisma migrate dev` (buat dan terapkan migration) |
| `npm run db:deploy` | `prisma migrate deploy` (terapkan saja, untuk server) |
| `npm run db:seed` | isi data contoh |
| `npm run db:reset` | hapus database, terapkan ulang migration, lalu seed |
| `npm run db:generate` | generate klien Prisma (jalan otomatis sesudah `npm install`) |

## Struktur repositori

```
prisma/               skema, migration, seed (seed-contoh-andrew.ts: stok dan forecasting contoh)
src/proxy.ts          penjaga lapis pertama: cek cookie sesi dan peran sebelum halaman dirender
src/app/(aplikasi)/   halaman yang butuh login, memakai kerangka sidebar (satu folder per area)
src/app/masuk/        halaman masuk
src/app/api/          SSE stok, rincian produk, ekspor CSV forecasting, API v1
src/components/ui/    komponen dasar: Button, Input, Card, Badge, Table
src/features/<area>/  kode fitur per area (komponen, aksi server, query)
src/lib/              db.ts (klien Prisma), area.ts (daftar area), format.ts (rupiah, tanggal WIB), cn.ts
tests/                tes node:test (npm test)
scripts/              simulasi-stok.ts, layanan-ai-tiruan.ts
docker/, docker-compose.yml   MySQL lokal
ai/                   layanan AI (FastAPI, Python), lihat bagian Layanan AI
.github/readme/       gambar untuk README
```

Tema ada di `src/app/globals.css`: token dari Figma, mode Light dan Dark lewat class `dark` di `<html>`. Kalau
menambah warna atau text style, ubah dulu di Figma lalu salin ke sana.

## Panduan pengembang

### Alur kerja git

- Satu fitur satu branch: `fitur/<nama>`, misalnya `fitur/kasir-transaksi`.
- Gabung ke `main` lewat pull request. Minta satu anggota lain meninjau.
- Migration yang sudah di-merge ke `main` tidak boleh diedit. Perubahan skema berarti migration baru
  (`npm run db:migrate -- --name <nama>`), di-commit bersama perubahan `schema.prisma`.
- Kalau dua branch sama-sama membuat migration, yang merge belakangan membuat ulang migration-nya di atas `main`
  terbaru.
- Jangan commit `.env`, sandi, atau data asli toko.
- Pesan commit dan dokumentasi berbahasa Indonesia.

### Build dan tech stack: Andrew

Andrew memegang bagian build: tech stack, project base, struktur repo, database dan migration, serta tooling.

- Menjaga `prisma/schema.prisma` dan folder `prisma/migrations`.
- Menjaga konfigurasi Next.js (`next.config.ts`), Tailwind (token di `globals.css`), ESLint, dan TypeScript.
- Menjaga skrip npm, `docker-compose.yml`, `.env.example`, dan alur rilis ke `main`.
- Meninjau PR yang mengubah skema, migration, atau dependensi (`package.json`, `package-lock.json`).

Anggota yang butuh tabel, kolom, atau paket baru membuka PR berisi perubahan itu, dan Andrew meninjaunya sebelum
merge. Fitur biasa di area masing-masing tidak perlu menunggu tinjauan ini.

### Pembagian area dan pemilik

Bagian Andrew sudah ditetapkan. Bagian Aira dan Susanta adalah **usulan** dari scope MVP di papan FigJam dan
section "Fitur Aira" di Figma, untuk disepakati tim.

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

- Bagian Aira mengikuti section "Fitur Aira" di Figma: produk dan satuan, barang masuk, peringatan stok,
  persetujuan harga, dan opname.
- Section "Fitur Susanta" di Figma masih kosong, jadi isinya mengikuti sisa scope MVP. Beban Aira terlihat lebih
  berat, silakan seimbangkan.
- Untuk halaman yang masih placeholder, ganti isi `AreaPlaceholder`, tetapi biarkan pembungkus
  `<Dijaga jalur="...">`.

### Memakai bagian Andrew dari fitur lain

**Hak akses**

- Daftar halaman dan peran yang boleh membukanya ada di `src/features/auth/peran.ts` (`daftarHalaman`).
- Halaman baru wajib ditambahkan di sana dan dibungkus `<Dijaga jalur="/alamat">`.
  `tests/halaman-dijaga.test.ts` gagal kalau lupa.
- Proxy menolak lebih dulu dari token, lalu `Dijaga` memeriksa ulang ke database.
- Server action wajib memeriksa sendiri. `wajibAksi` melempar `GalatAkses` dan mencatat `aksi_ditolak` di log kalau
  tidak boleh, lalu mengembalikan sesi kalau boleh:

```ts
const sesi = await wajibAksi((s) => bolehUbahStokCabang(s, cabangId), "Mengubah stok cabang lain");
```

**Nama pengguna**

- Tabel `pengguna` punya kolom `nama` (boleh kosong untuk akun lama).
- Untuk menampilkan orang di UI, pilih `nama` dan `username`, lalu pakai `namaTampil(pengguna)` dari
  `src/features/auth/peran.ts`. Fungsi ini memakai username kalau nama kosong.
- Data audit dan detail log tetap menyimpan id dan username.
- Akun dikelola owner di `/pengguna`; semua peran mengganti sandinya sendiri di `/akun`.

**Mengubah stok**

Semua perubahan stok (kasir, barang masuk, opname, transfer) lewat `src/features/stok/mutasi.ts` di dalam
`jalankanMutasi` (`src/features/stok/jalankan.ts`):

```ts
await jalankanMutasi((tx) =>
  kurangiStokFifo(tx, sesi, { produkId, cabangId, jumlah: 2, tipe: "jual", refId: nomorNota }),
);
```

- `kurangiStokFifo` mengunci baris stok, memotong batch tertua lebih dulu, menulis `buku_stok` per batch, dan
  mengembalikan potongan per batch beserta harganya (dipakai untuk `detail_transaksi`).
- Fungsi ini menolak admin yang mengubah cabang lain. `tambahStokBatch` dipakai barang masuk.
- Jangan menulis `stok_cabang` atau `batch_stok` langsung, karena layar real-time membaca `buku_stok`.

**Real-time**

- Server-Sent Events di `/api/stok/siaran`. Pemantau membaca baris `buku_stok` baru setiap 300 ms selama ada layar
  terbuka, jadi perubahan dari proses mana pun ikut tersiar.
- Di komponen klien, pakai `useSiaranStok` dan `useKoneksiStok` dari `src/features/stok/realtime.tsx`.
- Butuh server yang hidup terus (`next start` di VPS), tidak cocok untuk serverless.

Untuk mencoba sebelum kasir jadi, buka `/stok` di dua tab, lalu dari terminal:

```bash
npm run simulasi:stok -- --sebagai admin.karanglo.contoh --kode BAN-002 --jual 2
npm run simulasi:stok -- --sebagai owner.contoh --kode BAN-001 --cabang 2 --masuk 5
npm run simulasi:stok -- --sebagai admin.karanglo.contoh --kode BAN-001 --cabang 1 --jual 1   # ditolak
```

**Forecasting**

Halaman membaca tiga tabel yang diisi back-end dari jawaban layanan AI:

| Tabel | Isi |
|---|---|
| `model_forecast` | versi model dan akurasinya |
| `prediksi_mingguan` | aktual dan prediksi per produk, cabang, dan minggu, dengan rentang 80% |
| `rekomendasi_restock` | saran pesan per cabang beserta dasar hitungnya dan `penjelasan_ai` |

- Kalau `model_forecast` kosong, halaman menampilkan keadaan "Model prediksi belum siap".
- Seed mengisi ketiganya dengan **data contoh** (model `contoh-seed`, ditandai `contoh = true`) supaya tampilan bisa
  dicoba.
- `penjelasan_ai` berisi penjelasan singkat dari layanan AI: kalimat Gemini, atau templat kalau Gemini tidak
  tersedia. Halaman menampilkannya di kotak "Penjelasan AI" dengan label "Dibuat otomatis oleh AI".

<details>
<summary><b>Tes database (MySQL)</b></summary>
<br>

`npm test` melewati tes MySQL kecuali `DATABASE_URL_UJI` diisi database uji yang sudah di-migrate dan di-seed
(jangan database produksi). Tes itu mencoba dua penjualan bersamaan dan penolakan lintas cabang.

Tes `*-db.test.ts` membuat dan menghapus data, jadi pakai database terpisah, bukan `asah` yang dipakai
`npm run dev`. Cara membuatnya di container `asah-mysql` yang sama (sekali saja):

```bash
docker exec asah-mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS asah_uji CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL PRIVILEGES ON asah_uji.* TO \"$MYSQL_USER\"@\"%\";"'
DATABASE_URL="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji" npx prisma migrate deploy
DATABASE_URL="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji" npx prisma db seed
```

Tambahkan `DATABASE_URL_UJI="mysql://asah:asah_lokal@127.0.0.1:3306/asah_uji"` ke `.env`, lalu jalankan semua tes
berurutan. `DATABASE_URL` ikut diarahkan ke database uji supaya tidak ada modul yang menulis ke `asah`:

```bash
set -a && . ./.env && set +a && export DATABASE_URL="$DATABASE_URL_UJI" && \
  node --import tsx --test --test-concurrency=1 tests/*.test.ts
```

Setelah menarik migration baru dari `main`, jalankan lagi `prisma migrate deploy` ke `asah_uji` supaya strukturnya
tidak tertinggal. Sesuaikan sandi dan port bila `.env` kamu berbeda dari bawaan `docker-compose.yml`.

</details>

### Pencatatan galat HTTP

Jalankan `npm run db:generate` dan `npm run db:deploy` sebelum menjalankan aplikasi. Migration
`20261220113000_galat_http` mengizinkan `log_aktivitas.pengguna_id` kosong dan menambah indeks pada `aksi` dan
`waktu`. Akun dan riwayat lama tetap utuh.

**Cara kerja**

- Rute API v1 memakai `tanganiRute`. Rute stok dan forecasting yang punya format respons sendiri memakai
  `pantauRute`.
- Keduanya mencatat respons awal berstatus 400 ke atas, termasuk galat saat membuka API log, dengan aksi
  `galat_http` dan entitas `http`, langsung ke MySQL.
- Pencatatan yang gagal atau melebihi waktu tunggu 500 ms tidak mengubah respons.
- Di luar pencatatan ini: galat dari proksi atau kerangka kerja sebelum rute dijalankan, dan putusnya aliran stok
  setelah respons 200.

**Pengelompokan**

- Galat dengan pengguna, metode, jalur, dan status yang sama selama 60 detik sejak kejadian pertama menambah
  `jumlah` pada catatan pertama.
- Pengguna anonim dibedakan lewat sidik IP di memori. Atur proksi tepercaya agar menimpa `X-Forwarded-For` atau
  `X-Real-IP`. Jika IP tidak tersedia, permintaan anonim dikelompokkan bersama.
- Setiap proses menyimpan hingga 4.096 kelompok. Proses lain, pemuatan ulang server, atau penggusuran kelompok
  terlama dapat menghasilkan baris terpisah.

**Yang disimpan**

- ID permintaan pertama, jalur dengan ID diganti `:id`, pesan aman hingga 200 karakter, dan cabang dari sesi jika
  ada.
- Pencatat tidak menyalin isi permintaan, kueri, header, cookie, rincian validasi, alamat IP, atau respons mentah
  layanan hulu.

#### Menelusuri galat HTTP di log aktivitas

1. Sebagai owner, buka `/log`, pilih **Galat HTTP** pada kolom **Aktivitas**, lalu tekan **Tampilkan aktivitas**.
2. Untuk mempersempit hasil, isi **Status HTTP** dengan `4xx`, `5xx`, atau satu kode seperti `502`.
3. Kolom **Jalur HTTP** menerima sebagian jalur, misalnya `forecasting` atau `transaksi/:id`. Gunakan `:id` untuk
   nomor yang sudah dinormalkan.
4. Mengisi status atau jalur saat memilih **Semua aktivitas** juga membatasi hasil ke galat HTTP.

| Tanda di layar | Arti |
|---|---|
| Lencana kuning / merah | 4xx / 5xx |
| Angka di samping lencana | berapa kali galat terjadi dalam satu catatan (jumlah hasil pencarian menghitung catatan) |
| Kolom **Data terkait** | metode, jalur, serta layanan hulu dan durasi jika tersedia |
| **Tidak login** | catatan tidak terhubung ke akun |
| **Lihat rincian** | pesan dan ID permintaan |
| **Atur ulang** | mengembalikan filter ke bulan berjalan |

API owner menerima filter yang sama, misalnya
`GET /api/v1/log?dari=2026-12-01&sampai=2026-12-20&aksi=galat_http&status=5xx&jalur=forecasting`. Setiap baris
memuat `rincian` dan `galatHttp` (objek untuk galat HTTP yang valid, selain itu `null`). Nilai `pengguna` dapat
berupa `null`.

### Memperbarui prediksi lewat layanan AI

Ikuti [kontrak usulan v1](KONTRAK-API-AI.md). Back-end mengambil data dari MySQL, memanggil layanan, memeriksa
jawaban dengan Joi, lalu menyimpan hasil dalam satu transaksi. Halaman dan ekspor CSV tetap membaca hasil terakhir
di database saat layanan tidak tersedia.

| Pilihan layanan | `AI_URL` | Catatan |
|---|---|---|
| Tiruan untuk uji FS | `http://127.0.0.1:8021` | rata-rata bergerak 4 minggu, rentang sederhana, metrik contoh |
| Layanan asli di lokal | `http://127.0.0.1:8000` | model Poisson musiman (FastAPI, `Dockerfile` di port 8000), lihat [Menjalankan](#menjalankan) |
| Layanan asli di jaringan Docker | `http://asah-ai:8000` | layanan AE di jaringan internal, container `asah-ai` |

Kolom `penjelasan` ditulis Gemini API kalau container `asah-ai` diberi env `GEMINI_API_KEY`. Kalau Gemini lambat
atau kuotanya habis, layanan tetap menjawab dengan penjelasan templat dan menyebut alasannya di `peringatan`.

**Uji lokal dengan tiruan**

1. Setelah setup, gunakan MySQL lokal khusus uji yang sudah diisi seed. Isi `AI_URL=http://127.0.0.1:8021` di
   `.env`. Buat dua nilai acak berbeda untuk `AI_API_KEY` dan `JADWAL_KUNCI` dengan cara yang sama seperti
   `SESSION_SECRET`. Tiruan membaca `.env` dan memeriksa header `X-Api-Key`.
2. Terminal pertama: `npx tsx scripts/layanan-ai-tiruan.ts`. Terminal kedua: `npm run dev -- --port 3621`.
3. Masuk sebagai `owner.contoh` di `http://localhost:3621/forecasting`, lalu tekan **Perbarui prediksi**. Versi
   berubah dari `contoh-seed` ke `tiruan-fs-v1`.
4. Hentikan tiruan untuk mencoba galat koneksi. Untuk jawaban tidak lengkap, jalankan
   `AI_TIRUAN_GALAT=rusak npx tsx scripts/layanan-ai-tiruan.ts`. Nilai lain: `401`, `422`, dan `500`. Jalankan
   lagi tanpa variabel itu untuk kembali normal.
5. Jalankan `DATABASE_URL_UJI="mysql://asah:asah_lokal@127.0.0.1:3326/asah" npm test` bila MySQL uji ada di port
   3326. Sesuaikan URL dengan database uji lokal. Skrip tes tidak membaca `.env`.

- Jika port 8021 dipakai sistem, isi `AI_TIRUAN_PORT=18021` dan `AI_URL=http://127.0.0.1:18021` di `.env`, lalu
  jalankan ulang tiruan dan aplikasi. Tiruan bisa berjalan langsung tanpa container.
- Untuk menguji jawaban dengan kolom tambahan, jalankan `AI_TIRUAN_TAMBAHAN=1 npx tsx scripts/layanan-ai-tiruan.ts`.

**Mencoba layanan asli di lokal**

- Di folder `ai/`, jalankan `uv sync` lalu
  `AI_API_KEY=<nilai AI_API_KEY di .env> uv run uvicorn --factory asah_ai.api:buat_app --port 8000`, kemudian isi
  `AI_URL=http://127.0.0.1:8000` di `.env`. Butuh [uv](https://docs.astral.sh/uv/) dan Python 3.12 atau 3.13.
- Tambahkan `GEMINI_API_KEY=<kunci dari Google AI Studio>` di depan perintah itu untuk mencoba penjelasan Gemini.

> [!WARNING]
> Kunci Gemini hanya untuk container `asah-ai`, bukan untuk `.env` aplikasi Next.js, dan tidak boleh masuk GitHub.

**Data yang dikirim**

- Riwayat mencakup 52 minggu penuh sebelum Senin berjalan WIB. Penjualan contoh seed hanya mengubah stok. Tanpa
  nota selesai pada rentang itu, angka aktual dan prediksi tiruan bernilai nol.
- Lama pengiriman memakai rata-rata hari dari pesan sampai terima per produk dan cabang. Bila datanya kosong,
  tiruan memakai lima hari untuk ban dan velg atau tiga hari untuk produk lain.

#### Jadwal mingguan

`POST /api/forecasting/perbarui` dengan header `X-Jadwal-Kunci` memperbarui prediksi tanpa tombol. Contoh crontab
untuk mesin berzona Asia/Jakarta dan aplikasi lokal di port 3621, setiap Senin pukul 02.00 WIB:

```cron
0 2 * * 1 curl -fsS -X POST -H @/etc/bejostock/jadwal.header http://localhost:3621/api/forecasting/perbarui
```

1. Siapkan berkas `/etc/bejostock/jadwal.header` milik pengguna cron dengan izin `600`
   (`chmod 600 /etc/bejostock/jadwal.header`), di luar repositori.
2. Isi satu baris `X-Jadwal-Kunci: nilai-rahasia`, dengan `nilai-rahasia` diganti nilai `JADWAL_KUNCI` aplikasi.
   Dengan `-H @berkas`, kunci tidak muncul di argumen proses curl.
3. Untuk mesin berzona UTC, gunakan `0 19 * * 0` (Minggu pukul 19.00 UTC).

| Respons | Arti |
|---|---|
| `401` | kunci salah atau kosong |
| `409` | owner atau jadwal lain sedang memperbarui |
| `502` | koneksi gagal, penolakan data atau kunci, atau jawaban tidak sesuai kontrak |
| `503` | konfigurasi lokal belum lengkap |
| `504` | batas waktu 120 detik per panggilan terlewati |

<details>
<summary><b>Pencatatan dan penyimpanan hasil pembaruan</b></summary>
<br>

- Pembaruan lewat tombol tercatat di `log_aktivitas` dengan ID owner.
- Untuk tiap pemicu jadwal yang lolos pemeriksaan kunci, aplikasi mencetak satu baris JSON ke stdout berisi
  `pemicu`, `status`, `versi`, `jumlahKodeDilewati`, dan `durasiMs`. Jadwal tidak membuat akun pengguna.
- Galat jadwal masuk ke log aktivitas dengan jalur `POST /api/forecasting/perbarui`.
- Saat owner menekan **Perbarui prediksi**, kegagalan layanan hulu juga tercatat pada `POST /forecasting` dengan ID
  owner. Status di log untuk tombol ini mengikuti hasil panggilan layanan, walaupun pengiriman hasil aksi server ke
  peramban berhasil.
- Log memuat `hulu` bernilai `layanan-ai` dan `durasiMs` untuk rangkaian panggilan layanan, tanpa waktu akses
  basis data.
- Pembaruan versi yang sama mengganti prediksi mingguan dan menambah rekomendasi berstatus `baru`. Rekomendasi
  sebelumnya beserta status pilihan owner tetap tersimpan.
- Halaman dan ekspor CSV hanya menampilkan rekomendasi dengan waktu `dibuat` terbaru untuk model yang dipilih.

</details>

## Layanan AI: prediksi dan restock

Layanan di folder `ai/` memprediksi penjualan mingguan setiap ban di setiap cabang, lalu menyarankan berapa banyak
dan kapan harus memesan ulang. Setiap rekomendasi diberi penjelasan singkat yang ditulis **Gemini API**, dengan
templat sebagai cadangan. Back-end memanggilnya lewat REST API (FastAPI) sesuai
[`KONTRAK-API-AI.md`](KONTRAK-API-AI.md).

| | |
|---|---|
| **Model** | Poisson musiman (Bayes empiris), dibuat AE |
| **Akurasi** | WAPE mingguan **47,7%** lawan baseline 51,8%; galat total 12 minggu **15,9%** lawan 27,4% |
| **Kecepatan** | 666 pasangan ban-cabang × 52 minggu dalam sekitar 0,5 detik pada 1 vCPU |
| **AI generatif** | `gemini-3.1-flash-lite`, 666 dari 666 kalimat lolos pemeriksaan pada uji sungguhan |
| **Tes** | 175 tes pytest |

> [!TIP]
> **Model di Google Drive:** [folder model tim A26-CS233](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).
> Isinya model yang dipakai aplikasi, notebook Colab yang bisa langsung dijalankan (*Runtime → Run all*), dan model
> pembanding dari anggota tim DS.

Semua jalur berkas di bagian ini (`asah_ai/`, `laporan/`, `contoh/`) relatif terhadap folder `ai/`.

**Isi bagian ini:** [Checklist Gen AI](#pemenuhan-checklist-gen-ai) ·
[Masalah](#masalah-yang-diselesaikan) · [Data](#data) · [Preprocessing](#preprocessing) ·
[Model](#model-poisson-musiman) · [Perbandingan model](#perbandingan-model) ·
[Pengujian](#pengujian-pada-data-yang-disisihkan) · [Penyetelan](#penyetelan-dan-pengaruhnya) ·
[Keseimbangan data](#keseimbangan-data) · [Rekomendasi restock](#rekomendasi-restock) ·
[AI generatif](#penjelasan-dengan-ai-generatif) · [Integrasi](#integrasi-dengan-aplikasi-bejostock) ·
[REST API](#rest-api) · [Menjalankan](#menjalankan) · [Batasan](#batasan) ·
[Library dan sumber](#library-dan-sumber) · [Struktur folder](#struktur-folder-ai)

### Pemenuhan checklist Gen AI

**Main quest**

| Butir | Status | Bagian |
|---|---|---|
| Menjelaskan permasalahan yang diselesaikan model | ✅ Selesai | [Masalah yang diselesaikan](#masalah-yang-diselesaikan) |
| Membangun model AI yang disesuaikan dengan data dari tim Data Science | ✅ Selesai | [Data](#data), [Model](#model-poisson-musiman) |
| Menerapkan tahapan preprocessing sebelum data dipakai model | ✅ Selesai | [Preprocessing](#preprocessing) |
| Mencantumkan sumber setiap data, dataset, dan library | ✅ Selesai | [Data](#data), [Library dan sumber](#library-dan-sumber) |
| Mengunggah model ke Google Drive dan mencantumkan tautannya di README (bisa dilihat dan diunduh akun capstone) | ✅ Selesai | [Folder model di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m) |
| Membangun fitur tambahan AI generatif dengan API model proprietary | ✅ Selesai (Gemini API) | [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif) |
| Membandingkan minimal 2 model dengan metrik sama, tabel, dan alasan pemilihan | ✅ Selesai | [Perbandingan model](#perbandingan-model) |
| REST API FastAPI bersama FS yang bisa diakses back-end secara online | ✅ Kode selesai dan diuji bersama aplikasi; online setelah container `asah-ai` dijalankan di server tim | [REST API](#rest-api), [Integrasi](#integrasi-dengan-aplikasi-bejostock) |

**Side quest: Pengembangan Model AI**

| Butir | Status | Bagian |
|---|---|---|
| Memeriksa keseimbangan data antarkelas dan menanganinya jika tidak seimbang | ✅ Selesai | [Keseimbangan data](#keseimbangan-data) |
| Teknik peningkatan kinerja (augmentasi atau penyetelan hyperparameter) dan pengaruhnya | ✅ Selesai | [Penyetelan dan pengaruhnya](#penyetelan-dan-pengaruhnya) |
| Menguji model dengan data uji yang disisihkan dan metrik yang sesuai | ✅ Selesai | [Pengujian pada data yang disisihkan](#pengujian-pada-data-yang-disisihkan) |
| Melatih model tambahan, misalnya klasifikasi sentimen ulasan | ➖ Tidak dikerjakan | Toko tidak mengumpulkan ulasan pelanggan, jadi tidak ada data untuk melatihnya |

**Side quest: Fitur AI Generatif dan Model Pendukung**

| Butir | Status | Bagian |
|---|---|---|
| Menyusun prompt terstruktur (templat, few-shot) agar hasil konsisten dengan gaya bahasa usaha | ✅ Selesai | [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif) |
| Sistem RAG, klasifikasi intent, dan chatbot yang menolak pertanyaan di luar konteks (diuji 10 pertanyaan) | ➖ Tidak dikerjakan | BejoStock adalah aplikasi stok dan kasir tanpa fitur chatbot. Gemini hanya menerima fakta angka dari layanan, bukan pertanyaan bebas dari pengguna |

**Side quest: Penyajian dan Integrasi Model**

| Butir | Status | Bagian |
|---|---|---|
| Menyepakati kontrak API dengan FS sebelum pengembangan | ✅ Selesai | [REST API](#rest-api) |
| Menangani input tidak valid dan kegagalan layanan AI, termasuk API generatif lambat atau kuota habis, dengan pesan yang jelas | ✅ Selesai | [Preprocessing](#preprocessing), [AI generatif](#penjelasan-dengan-ai-generatif), [Integrasi](#integrasi-dengan-aplikasi-bejostock) |
| Menyediakan dokumentasi API yang bisa dicoba (Swagger/OpenAPI) | ✅ Selesai | [REST API](#rest-api) |
| Integrasi ke Telegram atau WhatsApp | ➖ Tidak dikerjakan | Hasil dipakai pemilik dan staf di aplikasi web BejoStock |

### Masalah yang diselesaikan

Bejo Ban menjual **333 jenis ban** di dua cabang. Selama ini pemilik memutuskan kapan dan berapa banyak memesan
berdasarkan perkiraan sendiri, sehingga ada dua kerugian sekaligus:

| Masalah | Dampak | Di data |
|---|---|---|
| **Ban laris kehabisan** | pembeli pergi ke toko lain | 240 dari 666 pasangan ban-cabang stoknya nol saat data diambil |
| **Ban jarang laku menumpuk** | modal tertahan di gudang | hampir separuh pasangan laku kurang dari sekali per dua minggu |

Model menjawab dua pertanyaan pemilik untuk setiap ban di setiap cabang:

1. Berapa banyak yang akan laku setiap minggu selama 12 minggu ke depan, beserta rentang wajarnya?
2. Berapa yang perlu dipesan, dan paling lambat kapan, supaya stok tidak habis sebelum kiriman datang?

Hasilnya dilihat pemilik dan staf di halaman Forecasting. Setiap rekomendasi disertai penjelasan dalam bahasa
sehari-hari dari AI generatif, supaya pemilik yang tidak terbiasa dengan istilah stok tetap paham alasannya.

### Data

> [!NOTE]
> Data latih adalah **data semi-sintetis** dari tim Data Science A26-CS233. Produk dan jumlah terjualnya berasal
> dari laporan penjualan asli Bejo Ban (`raw-data/` di repo DS). Yang dibuat tim DS hanya **tanggal** (penjualan
> disebar ke minggu-minggu, termasuk pola musim hujan November–Maret) dan **kode cabang** (BTU atau KRG), supaya
> bentuknya sesuai kontrak API.

- Berkasnya ada di `data-clean/` repo DS `muchammadwr/capstone-project-bejoban`. Berkas itu tidak disalin ke repo
  ini karena berasal dari data penjualan toko.
- Saat aplikasi berjalan, back-end mengirim data sungguhan dengan bentuk yang sama lewat `POST /v1/prediksi`.

| Berkas | Isi | Ukuran |
|---|---|---|
| `produk_master_ban.csv` | kode, kategori, merek, ukuran | 333 produk, semuanya kategori Ban; 10 tanpa merek |
| `riwayat_mingguan_ban.csv` | minggu (Senin), produk, cabang, jumlah terjual | 34.632 baris: 666 pasangan × 52 minggu, tanpa minggu bolong |
| `stok_ban.csv` | stok sekarang, batas minimum dari pemilik, lead time | 666 baris; 35 lead time kosong |
| `contoh_request_prediksi.json` | isi CSV di atas dalam format permintaan API | 4,3 MB |

**Ciri data yang menentukan pilihan model**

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

Semua langkah berjalan di layanan setiap kali ada permintaan (`asah_ai/layanan.py`), jadi data dari back-end
diperlakukan sama dengan data saat pengujian.

| # | Langkah | Yang dilakukan |
|---|---|---|
| 1 | **Validasi format** | tipe data, tanggal, jumlah tidak negatif, horizon 1–26 minggu, teks paling panjang 200 karakter, dan batas jumlah baris sebagai pengaman memori (20.000 produk, 40.000 stok, 2 juta baris riwayat). Kalau salah: `400 format_salah` dengan nama kolom yang salah |
| 2 | **Validasi isi** | `422` untuk `stok_ganda`, `riwayat_ganda`, `bukan_senin`, `riwayat_kosong`, `stok_kosong` |
| 3 | **Membuang minggu yang belum selesai** | riwayat pada atau sesudah `minggu_mulai` tidak dipakai, dengan peringatan |
| 4 | **Melewati produk yang tidak dikenal** | produk yang tidak ada di daftar produk dilewati, dengan peringatan |
| 5 | **Menyusun matriks pasangan × minggu** | minggu tanpa baris dianggap *belum ada data*, bukan nol |
| 6 | **Mengenali awal pencatatan** | minggu awal yang total penjualan seluruh tokonya nol dianggap *belum ada data* (penjelasan di bawah) |
| 7 | **Mengisi lead time kosong** | 5 hari untuk ban dan velg, 3 hari untuk kategori lain, sesuai kontrak |
| 8 | **Mengeluarkan pengaruh musim** | penjualan dibagi faktor musim (×1,26 untuk Nov–Mar) sebelum laju dasar tiap ban ditaksir |
| 9 | **Menarik deret pendek ke rata-rata** | ban yang riwayatnya pendek atau jarang laku ditarik ke laju rata-rata semua ban (penyusutan Bayes empiris) |
| 10 | **Musim dan acuan per kategori** | kategori dengan ≥ 20 pasangan mendapat musim dan laju acuan sendiri; kategori kecil memakai acuan semua produk |

- **Sengaja tidak ditolak** (supaya satu data salah tidak menggagalkan prediksi seluruh toko): lead time lebih dari
  180 hari dipangkas menjadi 180 hari, dan riwayat yang lebih tua dari 156 minggu diabaikan. Keduanya dengan
  peringatan.
- **Langkah 6.** Data aplikasi dimulai dari nol tanpa impor data kasir lama, padahal back-end selalu mengirim 52
  minggu dan mengisi minggu kosong dengan 0. Toko yang menjual sekitar 1.250 ban per minggu tidak pernah punya
  minggu tanpa penjualan sama sekali. Tanpa langkah ini, toko dengan 3 minggu data diprediksi menjual 110 pcs per
  minggu; dengan langkah ini 1.436 pcs (riwayat penuh: 1.412), dengan peringatan "Penjualan baru tercatat 3 minggu".
  Kalau belum ada penjualan sama sekali, jawabannya `422 belum_ada_penjualan`.
- **Langkah 8.** Selama riwayat belum memuat minimal 4 minggu musim ramai dan 4 minggu musim sepi, dipakai rasio
  1,26 dari data DS (`RASIO_MUSIM_BAWAAN`), bukan mengabaikan musim.

### Model: Poisson musiman

Untuk setiap pasangan ban dan cabang *i*:

```
laju_i     = (Σ terjual_i + a) / (Σ faktor_musim_minggu + b)
prediksi_i = laju_i × faktor_musim_minggu_depan
```

| Komponen | Penjelasan |
|---|---|
| `faktor_musim` | 1,26 untuk Nov–Mar dan 1 di bulan lain. Ditaksir ulang dari riwayat yang dikirim, atau memakai rasio data DS kalau riwayat belum memuat kedua musim |
| `a`, `b` | parameter sebaran Gamma yang ditaksir dari semua deret (Bayes empiris). Deret yang datanya banyak hampir tidak terpengaruh; deret yang datanya sedikit ditarik ke rata-rata |
| Rentang 80% | kuantil Poisson, atau Binomial Negatif kalau data lebih bergejolak. Ekornya dikalibrasi pada 8 minggu terakhir, terpisah untuk ban laris dan ban jarang laku |

**Tanpa berkas bobot.** Semua parameter (laju tiap ban, faktor musim, `a`, `b`, ekor rentang) dihitung ulang dari
riwayat di setiap permintaan, sekitar 0,5 detik untuk 666 pasangan × 52 minggu pada 1 vCPU. Tidak ada bobot yang
perlu dilatih atau disinkronkan, dan model selalu memakai data terbaru. Salinan model dan notebook Colab untuk
mencobanya ada di [folder model di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).

**Versi tetap per rilis.** Versi model dan metriknya ditulis backtest ke `asah_ai/model_terpasang.json`, ikut masuk
image, dan dilaporkan `GET /v1/model`. Back-end memanggil kesehatan, model, lalu prediksi, dan menolak hasilnya kalau
`versi_model` ketiganya berbeda. Versi baru muncul hanya kalau backtest dijalankan ulang dan image dibangun ulang.

### Perbandingan model

Sepuluh kandidat diuji dengan cara dan metrik yang sama: enam disusun AE, dan empat meniru metode tim Data Science
(notebook dan `model_output/` versi awal buatan Wildan di repo DS). Hasil lengkapnya ada di
`laporan/hasil_backtest.md` dan bisa diulang dengan `uv run python -m asah_ai.backtest --data ../data --keluar laporan`.

| Model | Cara kerja |
|---|---|
| Rata-rata 4 minggu (baseline) | rata-rata penjualan 4 minggu terakhir |
| Rata-rata 13 minggu | rata-rata 13 minggu terakhir |
| **Poisson musiman** | laju jual per ban × faktor musim, dengan penyusutan ke rata-rata |
| SBA + musim | Croston dengan koreksi Syntetos–Boylan, khusus permintaan yang jarang |
| LightGBM | gradient boosting global (objektif Poisson) dengan fitur lag, rata-rata bergerak, musim, merek, ukuran ring, dan cabang |
| LightGBM koreksi Poisson | LightGBM yang hanya mempelajari sisa kesalahan Poisson musiman |
| DS: SARIMA / Prophet / LightGBM total + porsi | meramal **total** penjualan semua ban (regresor musim hujan Nov–Mar), lalu membaginya ke tiap ban menurut porsi historisnya |
| DS: rata-rata 3 model + porsi | rata-rata ketiga ramalan total di atas, lalu dibagi menurut porsi (dipakai DS di `rekomendasi_stok_ban.json`) |

**Metrik**

| Metrik | Arti |
|---|---|
| **WAPE mingguan** (utama) | total \|aktual − prediksi\| dibagi total aktual. MAPE tidak dipakai sebagai metrik utama karena 47,6% minggu penjualannya nol |
| **WAPE total periode** | kesalahan jumlah 12 minggu per ban, paling dekat dengan keputusan memesan |
| **Bias** | total prediksi dibanding total aktual; negatif berarti meremehkan penjualan |

**Hasil** (5 titik waktu, masing-masing memprediksi 12 minggu ke depan, dijalankan di Google Colab):

| Model | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) | Selisih WAPE dari terendah, rentang 95% | Waktu 5 titik (detik) |
|---|---|---|---|---|---|
| DS: Prophet total + porsi | 47,5 | 15,9 | −0,7 | – | 1,6 |
| DS: rata-rata 3 model + porsi | 47,6 | 16,0 | −0,5 | 0,03 s.d. 0,13 | 1,7 |
| DS: SARIMA total + porsi | 47,6 | 15,9 | 0,6 | 0,04 s.d. 0,16 | 0,8 |
| SBA + musim | 47,6 | 16,2 | −1,5 | 0,04 s.d. 0,18 | 0,3 |
| **Poisson musiman** (dipasang) | **47,7** | **15,9** | 0,6 | 0,11 s.d. 0,24 | **0,03** |
| LightGBM koreksi Poisson | 47,8 | 15,9 | 0,6 | 0,19 s.d. 0,37 | 17,0 |
| DS: LightGBM total + porsi | 48,0 | 16,6 | −1,3 | 0,35 s.d. 0,73 | 0,2 |
| LightGBM | 48,4 | 17,3 | −0,1 | 0,6 s.d. 1,4 | 152,1 |
| Rata-rata 13 minggu | 49,2 | 20,1 | −0,5 | 1,5 s.d. 2,1 | 0,0 |
| Rata-rata 4 minggu (baseline) | 51,8 | 27,4 | −2,7 | 3,8 s.d. 4,8 | 0,0 |

Rentang 95% selisih dihitung dengan bootstrap per produk, bukan per baris, karena minggu-minggu dari produk yang
sama saling berkaitan. Kolom waktu adalah total kelima titik di runtime CPU Colab dan berubah mengikuti beban mesin.

> [!NOTE]
> Model di `model_output/` DS dilatih dari data kasir lama (`clean-data.csv`, 8 minggu, satu cabang) dan dinilai
> dengan MAE total harian, jadi angkanya tidak bisa dibandingkan langsung. Karena itu metodenya disalin ke backtest
> ini (`metode_ds` di `asah_ai/model.py`). Data kita mingguan, jadi musiman 7 hari diganti regresor musim hujan saja.

**Aturan memilih**

1. Ambil WAPE mingguan terendah.
2. Kalau rentang 95% selisih dengan model itu memuat nol, selisihnya tidak meyakinkan. Dari model yang seri, pilih
   yang paling sederhana.
3. Kalau masih seri, pilih WAPE total periode terendah, karena jumlah pesanan dihitung dari total kebutuhan beberapa
   minggu. Aturan ini ditambahkan setelah backtest pertama menunjukkan SBA dan Poisson musiman seri; pemecah seri
   sebelumnya (WAPE mingguan) akan memilih SBA hanya karena selisih 0,06 poin, jauh di dalam rentang derau.

> [!IMPORTANT]
> **Pengecualian yang disengaja.** Setelah metode DS ikut diuji, aturan di atas memilih **DS: Prophet total +
> porsi** (selisih 0,17 poin, rentang 95% 0,11 s.d. 0,24). Layanan **tetap memakai Poisson musiman**. Keputusan ini
> diambil setelah melihat hasil dan ditulis terbuka supaya pembaca bisa menilainya. Laporan backtest mencatat
> keduanya: "pemenang menurut aturan" dan "dipasang di layanan" (`MODEL_TERPASANG` di `asah_ai/backtest.py`).

**Alasan memilih Poisson musiman**

1. **Selisihnya tidak berarti untuk keputusan toko.** 0,17 poin sama dengan kira-kira 0,2 ban per 100 ban terjual.
   Untuk jumlah 12 minggu, dasar restock, keduanya sama-sama 15,9%. Dibanding baseline, Poisson musiman jauh lebih
   baik: 47,7% vs 51,8% per minggu dan 15,9% vs 27,4% untuk jumlah 12 minggu.
2. **Metode DS menganggap porsi tiap ban tidak pernah berubah.** Ban yang mulai laris, mulai ditinggal, atau baru
   masuk katalog tetap diberi porsi lamanya. Pada uji ketahanan dengan tren per ban, Poisson musiman 47,6 sedangkan
   Prophet + porsi 49,4. Aplikasi mulai dari data kosong dan katalognya berubah, jadi kondisi ini lebih mungkin.
3. **Bisa memprediksi produk baru.** Produk berriwayat pendek ditarik ke laju rata-rata. SBA memprediksi nol untuk
   produk yang belum pernah laku.
4. **Rentang restock langsung dari sebarannya.** Batas q80 dan q95 untuk tenggat dan jumlah pesan dihitung dari
   sebaran per ban. Metode porsi hanya memberi angka rata-rata.
5. **Ringan untuk server tim.** 0,03 detik untuk kelima titik, tanpa berkas bobot dan tanpa Prophet atau cmdstan di
   image Docker. LightGBM tidak lebih baik: karena penjualan mingguan hampir seacak Poisson, fitur lag tidak membawa
   informasi tambahan.

<details>
<summary><b>Awal musim ramai</b> (prediksi 2 Nov 2026, 6 minggu ke depan)</summary>
<br>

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

Rata-rata bergerak meremehkan penjualan sekitar 22% saat musim ramai mulai karena belum melihat kenaikan musim.
Kalau dipakai untuk memesan, stok ban laris akan kurang tepat di bulan paling ramai. Model yang memakai musim
berada dalam selisih 0,3 poin satu sama lain.

</details>

<details>
<summary><b>Uji ketahanan</b> (empat skenario data yang sengaja dibuat berbeda)</summary>
<br>

Data latih hanya satu set, jadi keempat skenario ini dibuat dari data penjualan tetapi sengaja diubah: penjualan
lebih bergejolak, tren naik atau turun per ban, musim yang berbeda tiap ban, dan stok yang sering kosong. WAPE
mingguan:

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

</details>

#### Perbandingan dengan model anggota tim DS

Setiap anggota tim Data Science juga membuat model di notebook masing-masing. Semuanya diuji ulang di Google Colab
dengan cara yang sama dengan backtest layanan:

- **Data sama persis:** `data-clean/` dari repo DS (SHA-256 keempat berkas identik dengan data backtest ini).
- **Cara uji sama:** 5 titik waktu (minggu ke-24, 28, 32, 36, 40), masing-masing 12 minggu ke depan, dan model
  dilatih ulang hanya dari data sebelum titik itu.
- **Kode notebook dijalankan apa adanya.** Yang diubah hanya cara memuat data dan daftar titik uji. Notebook milik
  masing-masing anggota tidak disalin ke repo ini.
- **Sudah dicek setia:** dengan konfigurasi asli, angka yang keluar sama dengan angka yang dilaporkan notebook.

**Siapa membuat apa**

| Model | Dibuat oleh | Tempat | Cara kerja | Hasil menurut notebook sendiri |
|---|---|---|---|---|
| **Poisson musiman** (dipasang) | Bintang (AE) | `ai/asah_ai/model.py` | laju jual per produk dan cabang dengan penyusutan, dikali faktor musim hujan Nov–Mar | WAPE 47,7, total 12 minggu 15,9 |
| SARIMA / Prophet / LightGBM total + porsi | Wildan (DS), versi awal 16 Des | `model_output/` di repo DS (dihapus 18 Des) | meramal total penjualan semua ban, lalu dibagi menurut porsi historis | MAE total harian pada data kasir lama, tidak bisa dibandingkan langsung |
| LightGBM pooled kuantil (P10, P50, P90) | Wildan (DS) | `notebook-wildan/` di repo DS | satu LightGBM untuk semua deret, fitur `lag_1`, `lag_2`, `roll_mean_4`, `roll_mean_8`, musim, dan atribut produk; P50 sebagai ramalan | WAPE 46,4%, ramalan 1 minggu ke depan |
| Hibrida Prophet + Croston (`prediksi_stok.ipynb`) | Hanidura (DS) | notebook Colab Hanidura | Prophet untuk deret *smooth*, Croston/SBA untuk deret *intermittent*, LightGBM global Tweedie untuk deret tanpa riwayat | WAPE 48,7, total 12 minggu 17,6 (2 titik × 12 minggu) |
| Hibrida *blending* (`model_prediksi_stok_hybrid-v2.ipynb`) | Hanidura (DS) | notebook Colab Hanidura | segmentasi SBC, *smooth* = 0,6 Prophet + 0,4 LightGBM, sisanya = 0,7 LightGBM + 0,3 SBA | WAPE 46,4 lawan baseline 47,2 (uji 2 minggu, 1 minggu ke depan) |

**Hasil dengan cara uji yang sama** (5 titik × 12 minggu; rentang 95% selisih WAPE terhadap Poisson musiman,
positif berarti lebih buruk):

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

Hybrid-v2 tidak ada di tabel ini karena hanya bisa meramal 1 minggu ke depan; hasilnya ada di rincian di bawah.

**Kesimpulan perbandingan**

- Poisson musiman dan metode top-down `model_output` DS seimbang: selisih WAPE mingguan 0,17 poin dan WAPE total 12
  minggu sama.
- Model notebook Wildan dan Hanidura lebih buruk dengan selisih yang meyakinkan (rentang 95% tidak memuat nol). Untuk
  total 12 minggu, dasar jumlah pesanan, selisihnya 2,7 sampai 17,5 poin.
- **WAPE mingguan perlu dibaca bersama bias.** Model yang sering menebak terlalu rendah tampak bagus di WAPE
  mingguan, tetapi membuat jumlah pesanan kurang.
- Semua model sudah dekat dengan batas kira-kira di data ini (≈46,7), dihitung dengan memberi tahu laju sebenarnya
  tiap deret dari seluruh 52 minggu. Total penjualan per minggu hampir tetap (koefisien variasi 3,7% di musim hujan
  dan 2,6% di musim kemarau), dan setelah musim dikeluarkan sebarannya hampir persis Poisson (rasio ragam terhadap
  rata-rata 0,975, autokorelasi lag-1 −0,02). Perbandingan perlu diulang setelah aplikasi mengumpulkan transaksi
  sungguhan.

<details>
<summary><b>Rincian model Wildan: LightGBM pooled kuantil</b></summary>
<br>

- Angka 46,4% di notebook berasal dari ramalan **1 minggu ke depan**: fitur lag di data uji dihitung dari penjualan
  aktual minggu sebelumnya. Layanan harus meramal 12 minggu sekaligus tanpa tahu penjualan di tengah jalan.
- Dengan cara uji notebook itu sendiri (latih sampai minggu ke-39, uji minggu ke-40 sampai 51, 1 minggu ke depan):
  LightGBM P50 46,4 dengan bias −19,2%, Poisson musiman 45,4 dengan bias −0,2%, baseline 49,9. Angka LightGBM dan
  baseline sama persis dengan notebook, dan cakupan P10–P90 juga sama (87,4%).
- P50 adalah **median**. Untuk ban yang laku kurang dari 1 per minggu mediannya 0, sehingga 51% ramalan 12 minggu
  bernilai tepat 0. Menebak 0 menurunkan WAPE mingguan tetapi membuat total kebutuhan kurang. Poisson musiman yang
  dipaksa menebak median juga "membaik" ke 43,9, tetapi biasnya menjadi −10,7%, jadi cara ini tidak dipakai.
- Saat meramal 12 minggu secara rekursif, median dimasukkan lagi sebagai lag, sehingga ramalan turun tiap minggu:
  dari 82% penjualan aktual di minggu ke-1 sampai 63% di minggu ke-12. Poisson musiman tetap di 98–104%. Pola yang
  sama terlihat di `prediksi_mingguan_ban.csv` DS: total ramalan turun dari 1.310 ban per minggu (14 Des 2026) ke
  1.105 (1 Mar 2027), padahal rata-rata musim hujan di data 1.412.
- Varian yang juga dicoba (12 minggu): LightGBM P50 dengan cadangan per ukuran ring untuk deret nol (WAPE 50,5,
  total 33,8) dan LightGBM objektif Poisson (WAPE 52,2, total 24,1, bias −4,6%). Tidak ada varian LightGBM yang
  menyusul Poisson musiman di data ini.

</details>

<details>
<summary><b>Rincian model Hanidura 1: hibrida Prophet + Croston</b></summary>
<br>

- Dengan konfigurasi asli notebook (titik minggu ke-28 dan 40), urutannya sama dengan uji 5 titik: Poisson 47,1,
  hibrida 48,8, Croston 48,8, LightGBM 49,1, baseline 51,4. Angka hibrida, Croston, LightGBM, dan baseline sama
  dengan yang dilaporkan notebook.
- Per segmen (WAPE mingguan / total 12 minggu):

  | Segmen | Hibrida | LightGBM | Poisson musiman |
  |---|---|---|---|
  | *Smooth* | 37,1 / 14,3 | 36,7 / 16,0 | 34,9 / 11,6 |
  | *Intermittent* | 106,7 / 37,9 | 105,4 / 39,4 | 105,8 / 35,3 |

- Cakupan rentang 80% hibrida 81,6%, sudah tepat. Rentang Poisson di layanan dikalibrasi ke sekitar 81%.
- Penyebab selisih yang ditemukan:
  - musim hujan diset Oktober–Maret, padahal Oktober di data termasuk musim sepi (sekitar 1.106 ban per minggu lawan
    1.410 di Nov–Mar), sehingga Prophet kelebihan 5–12% di minggu yang memuat Oktober;
  - Croston meramal datar tanpa musim, sehingga kurang sampai 15% saat masuk musim hujan;
  - alfa Croston dan jenis tren Prophet dipilih dari periode uji itu sendiri (notebook sudah menyebutnya sedikit
    optimistis);
  - LightGBM memberi ramalan positif untuk deret yang tidak pernah laku.
- Yang patut ditiru: backtest 12 minggu dari beberapa titik, evaluasi per segmen dan per horizon, uji produk baru,
  dan rentang 80% yang cakupannya tepat.

</details>

<details>
<summary><b>Rincian model Hanidura 2: hibrida <i>blending</i> (hybrid-v2)</b></summary>
<br>

Notebook ini hanya meramal minggu depan, sedangkan kontrak API meminta 12 minggu. Dengan cara ujinya sendiri (latih
sampai minggu ke-49, uji minggu ke-50 dan 51, lag dari data aktual):

| Model | Pembuat | WAPE (%) | Bias (%) |
|---|---|---|---|
| Rata-rata 4 minggu bergulir (baseline notebook) | – | 47,2 | −5,4 |
| SBA alfa 0,15 | Hanidura | 47,3 | −24,7 |
| LightGBM global | Hanidura | 48,9 | −1,3 |
| Hibrida *blending* (model final) | Hanidura | 46,3 | −9,1 |
| **Poisson musiman** | **Bintang (AE)** | **42,6** | −5,3 |

- Uji 2 minggu sangat dipengaruhi kebetulan: pada jendela 2 minggu lain (minggu ke-28 sampai 51), WAPE Poisson
  musiman berkisar 42,2 sampai 50,4 dan selalu lebih baik dari rata-rata 4 minggu.
- SBA memakai `p_eff = max(p_hat, nol_di_akhir + 1)` sehingga ramalannya kurang sekitar 25%.
- Bobot campuran 0,6/0,4 dan 0,7/0,3 belum diuji, dan segmen SBC dihitung dari seluruh data termasuk minggu uji.

</details>

#### Model tim Data Science untuk side quest DS

Ringkasan model anggota tim Data Science menurut butir side quest DS "Model Prediksi untuk Fitur Aplikasi" dan
"Penyediaan Data untuk Model AI". Isinya dari notebook dan README masing-masing anggota, ditambah hasil uji ulang di
atas. Notebook dan berkas modelnya ada di repo DS `muchammadwr/capstone-project-bejoban` dan di
[folder model tim di Google Drive](https://drive.google.com/drive/folders/1YcgdG_3s85LtjhF9pf5rI6k_zVDWcS7m).

**Model yang dibuat**

| Pembuat | Model | Jenis tugas | Horizon | Keluaran |
|---|---|---|---|---|
| Muchammad Wildan Alkautsar (DS), ds809b6y1039 | LightGBM pooled kuantil (`lgbm_pooled_p10/p50/p90.pkl`) | forecasting mingguan per ban dan cabang | 12 minggu (rekursif) | prediksi P50, rentang P10–P90, rekomendasi restock |
| Muchammad Wildan Alkautsar (DS), versi awal 16 Des | SARIMA, Prophet, dan LightGBM untuk total penjualan ban, lalu dibagi menurut porsi (`model_output/`) | forecasting total harian | 30 hari | ramalan total dan rekomendasi stok per ban |
| Hanidura Ayatulloh (DS), ds006b6y0710 | Hibrida per segmen: Prophet (*smooth*), Croston/SBA (*intermittent*), LightGBM global Tweedie *direct multi-horizon* (tanpa riwayat) | forecasting mingguan per ban dan cabang | 12 minggu | prediksi, rentang 80%, rekomendasi restock |
| Hanidura Ayatulloh (DS), ds006b6y0710 | Hibrida *blending* hybrid-v2: segmentasi SBC, *smooth* = 0,6 Prophet + 0,4 LightGBM, sisanya = 0,7 LightGBM + 0,3 SBA | forecasting mingguan per ban dan cabang | 1 minggu | prediksi dan rentang 80% |

**Feature engineering dan pengaruhnya**

- **Wildan:** `lag_1`, `lag_2`, `roll_mean_4`, `roll_mean_8` (digeser 1 minggu supaya tidak bocor), `bulan`,
  `minggu_ke`, `is_musim_hujan` (Nov–Mar), `cabang_kode`, `merek_grup` (8 merek teratas + lainnya), `kategori`, serta
  `lebar`, `profil`, dan `ring` dari teks ukuran.
  - `produk_kode` sengaja tidak dipakai supaya model bisa meramal produk baru dari atributnya.
  - Fitur yang paling banyak dipakai model: `roll_mean_8`, `roll_mean_4`, dan `lebar`; `is_musim_hujan` paling jarang.
  - Notebook belum menguji pengaruh tiap fitur dengan membuangnya satu per satu.
- **Hanidura:** atribut kategori, merek teratas, ring, dan cabang; horizon dijadikan fitur sehingga satu LightGBM
  melayani 12 minggu.
  - Hybrid-v2 menambah `roll_std_4`, `nonzero_rate_4`, `weeks_since_last_sale`, rata-rata penjualan produk sejenis
    (`peer_cat_ring_lag1`), `week_of_year`, `month`, dan `musim_hujan`.
  - Notebook pertama juga menyetel alfa Croston dan jenis tren Prophet (linear atau datar).
- **Temuan dari uji ulang:** fitur musim hujan di notebook Hanidura mencakup Oktober (musim sepi di data), sehingga
  Prophet kelebihan 5–12% di minggu yang memuat Oktober. Pada model Wildan, fitur lag membuat ramalan 12 minggu turun
  tiap minggu (dari 82% menjadi 63% penjualan aktual).

**Pengujian pada data yang disisihkan dan pencegahan kebocoran**

| Model | Pembagian data | Hasil menurut notebook | Catatan kebocoran |
|---|---|---|---|
| LightGBM kuantil (Wildan) | berbasis waktu: latih sampai 14 Sep 2026 (25.974 baris), uji 12 minggu berikutnya (7.992 baris) | WAPE 46,4 lawan baseline 49,9, cakupan P10–P90 87,4% | lag dan rata-rata bergerak digeser; tetapi lag di data uji memakai penjualan aktual, jadi ini ramalan 1 minggu ke depan |
| Hibrida Prophet + Croston (Hanidura) | *rolling origin* 2 titik × 12 minggu (uji 29 Jun–14 Sep dan 21 Sep–7 Des 2026) | WAPE total 12 minggu 17,6 lawan baseline 26,9 | segmentasi dihitung ulang dari data sebelum tiap titik; alfa Croston dan tren Prophet dipilih dari periode uji itu sendiri (disebut di notebook) |
| Hybrid-v2 (Hanidura) | 2 minggu terakhir sebagai data uji | WAPE 46,3 lawan baseline 47,2 | segmen SBC dihitung dari seluruh data, termasuk minggu uji |

**Perbandingan dan keterbatasan**

- Urutan dengan cara uji yang sama (WAPE mingguan): Poisson musiman 47,7; hibrida Hanidura 49,6; LightGBM P50
  Wildan 50,0; baseline 51,8. Metode total + porsi versi awal Wildan 47,5, seimbang dengan Poisson musiman.
- LightGBM P50 Wildan meremehkan total kebutuhan (bias −27,2%), karena median ban yang jarang laku bernilai 0.
- Croston/SBA di model Hanidura meramal datar tanpa musim, sehingga kurang sampai 15% saat masuk musim hujan.
- Hybrid-v2 hanya meramal 1 minggu ke depan, sedangkan kontrak API meminta 12 minggu, dan bobot campurannya belum
  diuji.
- Semua model dilatih dari data semi-sintetis: tanggal dan kode cabangnya dibuat tim DS (lihat [Data](#data)).

**Integrasi dan penyediaan data**

- Prediksi yang tampil di aplikasi berasal dari Poisson musiman (AE). Model DS tidak dipasang di layanan; model DS
  dijalankan ulang dan dibandingkan dengan cara uji yang sama, dan hasilnya menjadi dasar memilih model layanan.
- Data latih tim DS dipakai langsung untuk backtest dan pengujian. `data-clean/contoh_request_prediksi.json` milik DS
  sudah berbentuk permintaan `POST /v1/prediksi` sesuai kontrak (333 produk, 666 stok, 34.632 baris riwayat),
  sehingga layanan bisa diuji dengan data lengkap tanpa mengubah format.
- Penjelasan isi setiap berkas data ada di tabel bagian [Data](#data) dan di README notebook Wildan.

### Pengujian pada data yang disisihkan

Pengujian memakai backtest dengan titik awal bergulir (*rolling origin*):

- Di setiap titik (minggu ke-24, 28, 32, 36, dan 40), model hanya melihat riwayat **sebelum** titik itu. Dua belas
  minggu sesudahnya disisihkan sebagai data uji.
- Setelan model juga dipilih hanya dari riwayat sebelum titik, dengan menyembunyikan 8 minggu terakhirnya sebagai
  data validasi. Data uji tidak pernah dipakai untuk memilih apa pun.
- Fungsi model hanya menerima matriks riwayat sampai titik prediksi, jadi data masa depan tidak bisa bocor
  (`asah_ai/model.py`).

Metriknya sesuai jenis tugas, yaitu peramalan jumlah. F1-score (klasifikasi) dan precision@k (rekomendasi) tidak
cocok di sini, dan MAPE tidak terdefinisi di minggu tanpa penjualan.

| Uji | Hasil Poisson musiman |
|---|---|
| WAPE mingguan, 5 titik × 12 minggu | **47,7%** (baseline 51,8%) |
| WAPE total 12 minggu | **15,9%** (baseline 27,4%) |
| Cakupan rentang 80%, ban jarang laku | 81,0% |
| Cakupan rentang 80%, ban laris (≥ 2 per minggu) | 81,4% |

Angka ini dilaporkan `GET /v1/model` dan disimpan back-end di tabel `model_forecast`: `wape`, `mape`, dan
`wape_baseline` (rata-rata 4 minggu). MAPE hanya dihitung pada minggu yang ada penjualannya.

### Penyetelan dan pengaruhnya

Semua angka di bagian ini berasal dari backtest yang sama (5 titik × 12 minggu) dan tercatat di
`laporan/hasil_backtest.md`.

**1. Bobot data lama (`waktu_paruh`).** Dipilih otomatis di setiap titik dengan menyembunyikan 8 minggu terakhir.
Pilihannya semua minggu sama berat, atau bobot yang mengecil setengahnya tiap 26, 13, atau 6 minggu.

| Setelan | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| Dipilih otomatis per titik | 47,7 | 15,9 | 0,6 |
| **Semua minggu sama berat (dipakai layanan)** | **47,7** | **15,9** | 0,6 |
| Waktu paruh 26 minggu | 47,8 | 16,0 | 0,5 |
| Waktu paruh 13 minggu | 47,9 | 16,3 | 0,5 |
| Waktu paruh 6 minggu | 48,5 | 17,7 | 0,3 |

Pemilihan otomatis memilih "semua minggu sama berat" di kelima titik. Laju jual tiap ban stabil sepanjang tahun,
jadi mengikuti minggu terakhir justru membuat model terbawa derau. Layanan memakai setelan ini secara tetap.

**2. Penyusutan ke rata-rata.** Pada ban dengan riwayat penuh, penyusutan tidak berpengaruh (WAPE 47,7% dengan
penyusutan, 47,6% tanpa). Kegunaannya terlihat pada produk baru: 30% deret dipilih acak dan riwayatnya disembunyikan
kecuali *k* minggu terakhir.

| Riwayat produk baru | WAPE total 12 minggu, dengan penyusutan | tanpa penyusutan | WAPE mingguan, dengan | tanpa |
|---|---|---|---|---|
| 1 minggu | **41,0** | 46,1 | 58,7 | 57,6 |
| 2 minggu | **31,5** | 33,1 | 52,1 | 51,0 |
| 4 minggu | **25,7** | 26,3 | 49,0 | 48,5 |
| 8 minggu | 20,2 | 20,3 | 46,7 | 46,4 |
| 13 minggu | 17,4 | 17,4 | 45,6 | 45,4 |

Penyusutan menurunkan galat jumlah 12 minggu untuk produk berumur 1–4 minggu, misalnya dari 46,1% menjadi 41,0%
untuk produk berumur seminggu. Galat mingguannya naik sekitar 1 poin karena prediksi tidak lagi mengikuti satu
minggu yang kebetulan. Mulai 8 minggu pengaruhnya hilang. Layanan tetap memakai penyusutan karena restock bergantung
pada jumlah, bukan minggu per minggu.

**3. Asumsi musim ramai.**

| Asumsi | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| **Nov–Mar (dipakai)** | **47,7** | **15,9** | 0,6 |
| Okt–Mar | 49,0 | 17,0 | 4,4 |
| Nov–Apr | 47,7 | 15,9 | 0,0 |
| Tanpa musim | 50,1 | 20,0 | 10,0 |

Tanpa faktor musim, WAPE naik 2,4 poin. Nov–Apr setara dengan Nov–Mar, jadi batas akhir musim masih perlu dipastikan
ke pemilik toko.

**4. Kalibrasi rentang 80%.** Penjualan selalu bulat, jadi kuantil 10% dan 90% sebaran Poisson mencakup lebih dari
80% kejadian. Ekor rentang dikalibrasi pada 8 minggu terakhir, terpisah untuk dua kelompok. Dengan satu ekor untuk
semua, rentang ban laris terlalu sempit (sekitar 66%).

| Kelompok | Cakupan sebelum kalibrasi | Sesudah kalibrasi |
|---|---|---|
| Laku < 2 per minggu | 94,7% | 81,0% |
| Laku ≥ 2 per minggu | 88,1% | 81,4% |

**5. Kandidat lain juga disetel.** LightGBM: jumlah daun 7–63 dan jumlah pohon 300–800. SBA: alfa 0,03–0,2.
Semuanya dipilih otomatis di setiap titik, jadi setiap model diuji dengan setelan terbaiknya.

### Keseimbangan data

Tugas ini peramalan jumlah, bukan klasifikasi, jadi tidak ada label kelas. Yang diperiksa adalah padanannya:
seberapa timpang sebaran data antarkelompok.

| Kelompok | Jumlah | Porsi |
|---|---|---|
| Minggu tanpa penjualan | 16.489 dari 34.632 baris | 47,6% |
| Pasangan ban-cabang laku ≥ 2 per minggu | 162 dari 666 | 24,3% |
| Pasangan laku 0,5–2 per minggu | 214 dari 666 | 32,1% |
| Pasangan laku < 0,5 per minggu | 290 dari 666 | 43,5% |
| Penjualan cabang BTU : KRG | 69,8% : 30,2% | – |

Datanya memang timpang. Ini ditangani **tanpa oversampling atau undersampling**, karena keduanya akan mengubah volume
penjualan yang justru ingin diprediksi:

- Sebaran Poisson memodelkan minggu nol secara wajar, jadi minggu nol tidak perlu dibuang atau diberi bobot khusus.
- Ban yang jarang laku ditarik ke rata-rata, supaya satu penjualan kebetulan tidak membuat prediksinya melonjak.
- Kalibrasi rentang dilakukan terpisah untuk ban laris dan ban jarang laku, supaya kelompok besar tidak menentukan
  hasil kelompok kecil.
- Metrik utama adalah WAPE, yang tetap terdefinisi pada minggu nol.

### Rekomendasi restock

Rekomendasi dihitung dari prediksi, stok sekarang, batas minimum, dan lead time (`asah_ai/restock.py`):

| Keluaran | Cara hitung |
|---|---|
| Target stok | cukup dengan peluang **95%** untuk masa lead time + 7 hari (sampai perhitungan mingguan berikutnya) |
| `prediksi_kebutuhan` | rata-rata kebutuhan selama lead time, dibulatkan ke atas |
| `safety_stock` | target dikurangi kebutuhan, sehingga `saran_jumlah` = kebutuhan + safety stock − stok (tidak pernah negatif). Rumusnya sama dengan di aplikasi |
| `saran_tanggal` | hari terakhir memesan supaya stok cukup sampai kiriman datang, dengan peluang **80%**. Kalau tanggal juga memakai 95%, hampir semua ban terlihat mendesak hari ini |
| `batas_minimum` | aktif jika lebih dari nol. Penjelasan menyebut batasnya jika batas itu menentukan jumlah pesan, atau stok sudah sama dengan atau di bawah batas |
| `penjelasan` | kalimat pendek (≤ 300 karakter) tentang laju jual, kapan stok habis, dan kapan harus memesan. Ditulis Gemini, dengan templat (`jelaskan` di `restock.py`) sebagai cadangan |

Contoh penjelasan templat:

> *"Diperkirakan laku sekitar 2,5 pcs per minggu. Stok 2 pcs diperkirakan habis sekitar 24 Des. Pesan 6 pcs hari
> ini, karena kiriman butuh sekitar 5 hari."*
>
> *"Hampir tidak pernah laku. Stok 2 pcs. Pesan 1 pcs hari ini untuk menjaga batas minimum 2 pcs."*

### Penjelasan dengan AI generatif

Fitur ini memenuhi checklist Gen AI "fitur tambahan generatif AI dengan API model proprietary". Kodenya ada di
`asah_ai/generatif.py`.

**Model menghitung, Gemini menulis.** Model Poisson musiman menghitung semua angka. Gemini hanya merangkai angka yang
sudah jadi menjadi kalimat, jadi angka rekomendasi tidak pernah berubah karena AI.

```mermaid
flowchart LR
    A["POST /v1/prediksi"] --> B["Model Poisson musiman<br>prediksi dan restock"]
    B --> C["Fakta per rekomendasi<br>angka dan tanggal saja"]
    C --> D["Gemini API<br>120 rekomendasi per panggilan"]
    D --> E{"Periksa<br>tiap kalimat"}
    E -->|lolos| F["Penjelasan Gemini"]
    E -->|gagal| G["Penjelasan templat"]
    F --> H["Jawaban ke back-end<br>kolom penjelasan_ai"]
    G --> H
```

**Mengapa Gemini.** Tier gratisnya cukup untuk perhitungan mingguan, mendukung jawaban JSON dengan skema, dan punya
SDK Python resmi (`google-genai`). Model bawaannya `gemini-3.1-flash-lite`, dipilih dari perbandingan di bawah, dan
bisa diganti lewat env `GEMINI_MODEL`.

**Prompt terstruktur** (`SISTEM`, `CONTOH`, `SKEMA` di `generatif.py`)

1. **Instruksi sistem** menjelaskan arti setiap fakta dan 9 aturan menulis:
   - bahasa Indonesia sehari-hari, paling panjang 220 karakter, tanpa merek atau markdown;
   - selalu menyebut laku dan stok, dan hanya memakai angka dari fakta (laju "1 pcs tiap 3 minggu" tidak boleh
     diubah ke desimal);
   - wajib menyebut jumlah dan tenggat kalau perlu pesan, dan wajib bilang "belum perlu pesan" kalau saran 0;
   - menyebut riwayat pendek, dan menyebut batas minimum kalau itu alasan memesan;
   - memakai penanda `{stok}`, `{saran}`, `{batas}`, `{habis}`, dan `{tenggat}` untuk stok, jumlah pesan, batas
     minimum, tanggal habis, dan tenggat pesan.
2. **Contoh few-shot:** tiga pasang contoh berisi enam rekomendasi (pesan hari ini, pesan nanti, belum perlu pesan,
   stok kosong yang hampir tidak pernah laku, stok kosong dengan riwayat pendek, musim hujan, barang yang jarang laku,
   dan pesanan karena batas minimum). Jawaban contoh memakai penanda, dan tes memastikan setiap contoh lolos
   pemeriksaan yang sama.
3. **Skema JSON** jawaban: `{"hasil": [{"id", "penjelasan"}]}`, satu butir per rekomendasi.

Contoh fakta yang dikirim untuk satu rekomendasi:

```json
{"id": 0, "laku": "sekitar 2,5 pcs per minggu", "stok": 1, "perkiraan_habis": "16 Des", "saran_jumlah": 4,
 "pesan_paling_lambat": "15 Des", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"}
```

**Penanda angka dan tanggal** (`isi_penanda`)

- Gemini menulis misalnya *"Stok {stok} pcs diperkirakan habis {habis}. Pesan {saran} pcs paling lambat
  {tenggat}."*, lalu kode memeriksa peran tiap penanda sebelum mengisinya dari fakta.
- Penanda tertukar ditolak walaupun nilainya sama.
- Hanya angka laju jual, lama kirim, dan riwayat yang boleh disalin langsung dari fakta. Ketiganya juga boleh ditulis
  sebagai `{laku}`, `{lead}`, dan `{riwayat}`. Untuk pesanan hari ini, frasa "hari ini" juga diterima.

**Pemeriksaan setiap kalimat** (`periksa`, setelah penanda diisi). Kalimat ditolak dan diganti templat kalau:

- panjangnya di luar 20–300 karakter, atau memuat markdown, tautan, atau kata bahasa Inggris;
- memuat bilangan yang ditulis dengan huruf, atau angka yang tidak ada di fakta (misalnya tahun);
- tanggal habis, tenggat, atau lama kirim tidak sesuai dengan fakta masing-masing;
- angka ada di fakta tetapi di tempat yang salah (lapis kedua): angka pertama setelah "stok" atau "sisa" harus sama
  dengan stok, dan angka pertama setelah "pesan" harus sama dengan jumlah pesan. Jadi *"Stok masih {saran} pcs,
  pesan {stok} pcs"* juga ditolak;
- fakta berisi `batas_minimum` tetapi kalimat tidak menyebut batas minimum dan angkanya, atau menyatakan stok cukup
  untuk beberapa bulan saat stok sudah sama dengan atau di bawah batas;
- perlu pesan tetapi tidak menyebut jumlah dan tenggat, atau malah bilang belum perlu pesan;
- tidak perlu pesan tetapi tidak bilang belum perlu pesan;
- riwayat masih pendek tetapi kalimat tidak menyebut bahwa angkanya masih kasar.

**Lambat, kuota habis, dan galat.** Back-end menunggu paling lama 120 detik, jadi:

| Situasi | Penanganan |
|---|---|
| Gemini lambat | semua panggilan dibatasi 45 detik (`GEMINI_BATAS_DETIK`, paling lama 90). Retry otomatis SDK dimatikan, karena bisa mengulang 4 kali dengan jeda sampai 60 detik |
| Waktu habis di tengah jalan | kelompok dikirim mulai dari rekomendasi paling mendesak (perlu pesan, tenggat terdekat), jadi yang terpenting sudah mendapat kalimat Gemini |
| Kuota habis (`429`) | pengiriman kelompok berikutnya dihentikan supaya kuota tidak makin terkuras |
| Galat lain (jaringan, 5xx, JSON rusak) | diulang sekali kalau sisa waktu masih lebih dari 10 detik |
| Perhitungan ulang di hari yang sama | kalimat yang sudah jadi diambil dari cache memori, Gemini tidak dipanggil ulang |
| Rekomendasi tanpa kalimat Gemini | memakai templat, dan `peringatan` menyebut jumlah serta alasannya, misalnya *"Penjelasan AI generatif dipakai untuk 120 dari 666 rekomendasi. Sisanya memakai penjelasan templat karena batas kuota Gemini sedang tercapai."* |

Prediksi tetap tersimpan, jadi kegagalan Gemini tidak pernah membuat halaman forecasting kosong.

> [!IMPORTANT]
> **Data yang dikirim ke Gemini** hanya fakta di atas: angka, tanggal, dan musim. Kode produk, cabang, merek, ukuran,
> harga, dan data pelanggan tidak dikirim (dites). Ini penting karena data di tier gratis Gemini API dipakai Google
> untuk memperbaiki produknya.

**Setelan** (env container `asah-ai`)

| Env | Bawaan | Arti |
|---|---|---|
| `GEMINI_API_KEY` | kosong | kunci dari Google AI Studio. Kosong berarti fitur generatif mati dan semua penjelasan memakai templat |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | model Gemini |
| `GEMINI_BATAS_DETIK` | `45` | batas waktu semua panggilan Gemini per prediksi (5–90) |
| `GEMINI_UKURAN_KELOMPOK` | `120` | rekomendasi per panggilan (666 rekomendasi = 6 panggilan) |
| `GEMINI_PARALEL` | `6` | panggilan yang berjalan bersamaan |

**Pemilihan model dan hasil uji dengan Gemini sungguhan** (20 Des 2026, Colab, tier gratis, data DS lengkap 666
rekomendasi, pemeriksaan yang sama untuk semua model, dari model yang tersedia untuk kunci tim):

| Model | Kalimat yang lolos | Waktu 666 rekomendasi | Catatan |
|---|---|---|---|
| **`gemini-3.1-flash-lite`** (dipilih) | **666 dari 666, tiga kali berturut-turut** | 13–30 detik | kalimat paling ringkas (median 86–98 karakter) dan bervariasi |
| `gemini-3.5-flash-lite` | 625–666 dari 666 (93,8–100%) | 12–15 detik | kadang menulis tenggat "besok" untuk barang yang harus dipesan hari ini; kalimat lebih panjang; sekali dijawab 503 |
| `gemma-4-26b-a4b-it` | 12 dari 666 | lewat batas 45 detik | lambat, kuota per menit kecil, sebagian jawaban rusak |
| `gemini-3.8-flash` | 0 | – | server penuh (503 dan 504) di tier gratis saat diuji |
| `gemini-2.5-flash-lite` | 0 | – | ditolak 400: instruksi sistem tidak didukung di versi API yang dipakai SDK |

Waktu 3.1-flash-lite naik turun mengikuti beban server Gemini, tetapi masih di bawah batas 45 detik. Kalau lewat,
rekomendasi yang belum selesai memakai templat. Angka rekomendasi selalu sama persis dengan mode templat.

Contoh kalimat yang lolos:

> *"Stok 5 pcs akan habis 28 Des dengan penjualan 4,3 pcs per minggu. Pesan 7 pcs hari ini."*
>
> *"Laku sekitar 0,5 pcs per minggu, stok 1 pcs habis 2 Jan. Pesan 2 pcs paling lambat 22 Des."*
>
> *"Ban ini laku sekitar 1 pcs tiap 3 minggu, stok sisa 1 pcs dan akan habis 6 Jan. Pesan 1 pcs paling lambat
> 29 Des karena musim hujan buat penjualan ramai."*

<details>
<summary><b>Riwayat perbaikan prompt (v1 sampai v4) dan review FS</b></summary>
<br>

| Versi | Perubahan | Hasil |
|---|---|---|
| `penjelasan-v1` | prompt pertama | 650–660 dari 666 (97,6–99,1%) |
| `penjelasan-v2` | aturan dan contoh untuk tiga penyebab penolakan: laju "1 pcs tiap 3 minggu" diubah ke desimal, stok kosong dengan riwayat pendek tidak menyebut angka masih kasar, dan barang yang tidak perlu dipesan hanya dijawab "Belum perlu pesan." | 666 dari 666, tiga putaran berturut-turut |
| `penjelasan-v3` | pemeriksaan angka setelah kata "stok" dan "pesan" (review FS) | 611 dari 666; masih bisa diakali dan menolak kalimat yang benar |
| `penjelasan-v4` | penanda angka sesuai usulan FS, ditambah penanda fakta lain | 546 dari 666 sebelum `{laku}` diterima, lalu **666 dari 666** |

Review FS pada PR #32 menemukan dua celah, dan keduanya sudah ditutup:

1. **Angka yang tertukar lolos.** Untuk stok 2 dan saran 6, kalimat *"Stok masih 6 pcs, pesan 2 pcs"* diterima karena
   kedua angka ada di fakta. Pemeriksaan posisi (`v3`) menolaknya, tetapi masih bisa diakali (*"6 pcs stok tersisa,
   2 pcs perlu dipesan"*) dan menolak kalimat yang benar (*"Stok kosong dengan penjualan 0,5 pcs per minggu"*).
   Penanda angka (`v4`) menutup celah ini: semua jumlah pesan (655) dan semua stok yang bukan nol (517) ditulis
   dengan penanda.
2. **Batas minimum tidak disebut.** Barang yang hampir tidak pernah laku bisa mendapat saran "pesan 1 pcs" tanpa
   alasan. Sekarang `restock.py` menandai saran seperti ini, templat menyebut batasnya, dan fakta untuk Gemini berisi
   `batas_minimum`. Di data DS ada 4 rekomendasi seperti ini, dan keempatnya menyebut batas minimum.

**Catatan jujur dari uji**

- Pada uji pertama dengan kelompok 60 (12 panggilan), dua perhitungan berturut-turut dalam satu menit terkena 429 dari
  batas per menit tier gratis: hanya 240 dari 666 yang mendapat kalimat Gemini. Cadangan bekerja benar, tetapi
  kelompok kemudian diperbesar menjadi 120 (6 panggilan), dan sejak itu tidak ada 429.
- Pemeriksaan menjamin angka, jumlah pesan, dan tenggat benar, tetapi tidak bisa menilai logika kalimat. Kadang
  Gemini mengaitkan musim hujan secara longgar, misalnya *"habis 7 Jan karena musim hujan"*. Angkanya tetap benar,
  jadi dibiarkan.

</details>

### Integrasi dengan aplikasi BejoStock

Prediksi diperbarui saat pemilik menekan **Perbarui prediksi** di halaman Forecasting, atau otomatis lewat
[jadwal mingguan](#jadwal-mingguan).

```mermaid
sequenceDiagram
    autonumber
    actor O as Owner / jadwal Senin
    participant N as Back-end Next.js
    participant DB as MySQL
    participant AI as Layanan AI (asah-ai)
    participant G as Gemini API
    O->>N: Perbarui prediksi
    N->>DB: ambil riwayat 52 minggu, stok, produk
    N->>AI: GET /v1/kesehatan, GET /v1/model
    N->>AI: POST /v1/prediksi
    AI->>G: fakta angka saja
    G-->>AI: kalimat penjelasan
    AI-->>N: prediksi, rekomendasi, peringatan
    N->>N: validasi Joi (jawaban-ai.ts)
    N->>DB: simpan model_forecast, prediksi_mingguan, rekomendasi_restock
    N-->>O: grafik, tabel, dan kotak "Penjelasan AI"
```

- Gemini dipanggil oleh layanan AI di server, tidak pernah dari browser. `GEMINI_API_KEY` hanya ada di env container
  `asah-ai`.
- Penjelasan disimpan bersama rekomendasinya di kolom `penjelasan_ai`, jadi riwayat hasil AI generatif tetap ada walau
  prediksi diperbarui minggu berikutnya.
- Kotak **Penjelasan AI** diberi label *"Dibuat otomatis oleh AI"* dan catatan *"Ini saran, bukan keputusan. Cek lagi
  angka di atas sebelum memesan."*

**Pesan yang dilihat pengguna.** Back-end (`src/features/forecasting/layanan-ai.ts`) mengubah setiap kegagalan menjadi
pesan berbahasa Indonesia, dan prediksi lama tetap tampil:

| Kejadian | Yang dilihat pemilik |
|---|---|
| Aplikasi baru tanpa penjualan (`422`, `belum_ada_penjualan` atau `riwayat_kosong`) | "Layanan AI menolak data prediksi. Alasan: Belum ada penjualan yang tercatat." |
| Data lain yang tidak bisa diproses (`400`/`422`) | "Layanan AI menolak data prediksi." |
| `AI_URL` atau `AI_API_KEY` belum diatur di aplikasi | "Alamat atau kunci layanan AI belum diatur." |
| Kunci layanan salah (`401`) | "Kunci layanan AI ditolak. Periksa AI_API_KEY." |
| Layanan galat (`500`) | "Layanan AI sedang bermasalah. Coba lagi nanti." |
| Layanan mati atau tidak terhubung | "Layanan AI tidak dapat dihubungi. Coba lagi nanti." |
| Layanan tidak menjawab dalam 120 detik | "Layanan AI tidak menjawab dalam 120 detik." |
| Jawaban tidak sesuai kontrak | "Jawaban layanan AI tidak sesuai kontrak. Prediksi lama tetap tersedia." |
| Gemini lambat, kuota habis, atau galat | tidak ada pesan galat: rekomendasi tetap tersimpan dengan penjelasan templat, alasannya dicatat lewat `peringatan` |

Kegagalan Gemini sengaja tidak ditampilkan sebagai galat, karena angka rekomendasinya tetap benar. Back-end hanya
menerjemahkan kode galat yang dikenal (`pesanDitolak` di `jawaban-ai.ts`); teks dari layanan tidak diteruskan ke
pengguna.

**Uji menyeluruh** (Colab: MySQL 8, aplikasi Next.js, layanan AI, dan Gemini sungguhan)

- ✅ Typecheck, lint, dan `npm test` aplikasi lulus (370 tes, termasuk tes MySQL). Build produksi lulus.
- ✅ Aplikasi baru tanpa penjualan: tombol **Perbarui prediksi** menampilkan pesan penolakan dalam beberapa detik,
  tanpa merusak halaman. (Uji ini sebelum commit FS `5b560c2`; sekarang pesannya ditambah *"Alasan: Belum ada
  penjualan yang tercatat."*)
- ✅ Setelah 20 minggu transaksi uji: tombol yang sama selesai dalam 7 detik, dan 18 dari 18 rekomendasi berisi
  kalimat Gemini yang tampil di kotak **Penjelasan AI**.
- ✅ Pemicu jadwal menjawab 200 dalam 1–2 detik karena kalimat diambil dari cache, dan kunci yang salah ditolak 401.
- ✅ Tanggal habis di penjelasan sama dengan kartu **Perkiraan habis** di halaman (keduanya memakai hari ini +
  floor(stok / laju harian)).

### REST API

**Kesepakatan kontrak dengan FS.** Kontrak ditulis lebih dulu oleh FS (Andrew) sebagai usulan v1 di
`KONTRAK-API-AI.md` (11 Des 2026), lalu layanan dibangun mengikutinya: alamat, format permintaan dan jawaban, header
kunci, dan kode galat. Poin terbuka dijawab AE di kontrak yang sama:

1. Horizon 12 minggu dan rentang 80% dipakai apa adanya.
2. Pemilihan model dan setelan dilakukan terpisah lewat backtest, dan `versi_model` tetap selama satu rilis. Laju
   jual tiap ban dihitung ulang di setiap permintaan karena ringan (0,5–1,1 detik dengan 1 vCPU).
3. Isi `penjelasan` disepakati tim pada 20 Des 2026: ditulis Gemini API dengan templat sebagai cadangan. Bentuk
   jawaban tidak berubah.

Kecocokan dengan kontrak diuji dua kali: oleh tes otomatis di repo ini, dan dengan validator Joi milik back-end
(`jawaban-ai.ts`) dalam 5 skenario data.

Semua alamat membutuhkan header `X-Api-Key` yang isinya sama dengan env `AI_API_KEY`. Ini kunci bersama antara
back-end dan layanan, bukan kunci API layanan AI pihak luar.

| Metode | Alamat | Kegunaan |
|---|---|---|
| `GET` | `/v1/kesehatan` | cek layanan hidup, beserta versi model terpasang |
| `POST` | `/v1/prediksi` | menghitung prediksi mingguan dan rekomendasi restock |
| `GET` | `/v1/model` | info model terpasang dan metrik evaluasinya, tersedia sejak container menyala |
| `GET` | `/docs` | Swagger yang bisa langsung dicoba: **Authorize**, isi kunci, lalu **Try it out** |

> [!WARNING]
> `/docs` dan `/openapi.json` hanya ada kalau env `AI_DOKUMENTASI=1`, karena keduanya tidak meminta kunci. Nyalakan
> di lokal saja.

Kode galat selalu berbentuk `{"galat": {"kode": "...", "pesan": "..."}}`:

| Status | Kode | Arti |
|---|---|---|
| 400 | `format_salah` | bentuk JSON atau tipe data salah |
| 401 | `kunci_salah` | `X-Api-Key` tidak ada atau salah |
| 422 | `stok_ganda`, `riwayat_ganda`, `bukan_senin`, `riwayat_kosong`, `stok_kosong`, `belum_ada_penjualan` | isi data tidak bisa diproses |
| 500 | `galat_layanan` | galat tak terduga di layanan |

**Catatan untuk back-end**

- `versi_model` sama di ketiga alamat selama satu rilis, misalnya `poisson-20261218`. Urutan kesehatan → model →
  prediksi sudah diuji dengan validator `jawaban-ai.ts`.
- Minggu kosong ditulis `0`, sesuai kontrak. Minggu awal yang seluruh tokonya nol dianggap belum ada data
  (preprocessing langkah 6).
- Metrik di `GET /v1/model` selalu berupa angka.
- `prediksi_kebutuhan` adalah kebutuhan selama lead time, sesuai kontrak, bukan prediksi 4 minggu.
- Layanan tidak menyimpan status, jadi boleh dijalankan lebih dari satu proses.
- Pesanan yang sudah dikirim tetapi belum datang belum ada di kontrak. Untuk ban dengan lead time lebih dari 7 hari,
  saran yang sama bisa muncul dua kali.
- Dengan Gemini aktif, `POST /v1/prediksi` bisa memakan waktu sampai sekitar 50 detik (batas Gemini 45 detik
  ditambah hitungan model), masih di bawah batas tunggu back-end 120 detik.

### Menjalankan

Semua perintah dijalankan dari folder `ai/`.

**Dengan [uv](https://docs.astral.sh/uv/)**

```bash
uv sync
AI_API_KEY=kunci-lokal AI_DOKUMENTASI=1 GEMINI_API_KEY=kunci-gemini uv run uvicorn --factory asah_ai.api:buat_app --port 8000
```

**Dengan Docker** (port dibuka hanya untuk 127.0.0.1; back-end di jaringan Docker memakai `http://asah-ai:8000`)

```bash
docker build -t asah-ai .
docker run --rm -p 127.0.0.1:8000:8000 -e AI_API_KEY=kunci-lokal -e GEMINI_API_KEY=kunci-gemini asah-ai
```

**Kunci**

- `GEMINI_API_KEY` dibuat gratis di [Google AI Studio](https://aistudio.google.com/apikey). Tanpa kunci ini layanan
  tetap jalan dan semua penjelasan memakai templat.
- `AI_API_KEY` dibuat dengan `python3 -c "import secrets; print(secrets.token_urlsafe(32))"` dan dibagikan ke
  back-end secara pribadi. Layanan menolak menyala kalau `AI_API_KEY` kosong.
- Kedua kunci hanya diisi di env server dan tidak boleh masuk GitHub.

**Mencoba permintaan** (`contoh/permintaan_kecil.json` berisi data karangan tanpa data toko)

```bash
curl -H "X-Api-Key: kunci-lokal" -H "Content-Type: application/json" \
  --data-binary @contoh/permintaan_kecil.json http://localhost:8000/v1/prediksi
curl -H "X-Api-Key: kunci-lokal" http://localhost:8000/v1/model
```

Uji di container dengan batas 1 vCPU dan data lengkap (666 pasangan × 52 minggu): status healthy, jawaban dalam
0,5–1,1 detik, memori 140–280 MB (batas container yang dicoba 512 MB).

**Pengembangan**

```bash
uv run pytest                                                # 175 tes, tanpa memanggil Gemini sungguhan
uv run python -m asah_ai.backtest --data ../data --keluar laporan  # 5–11 menit, juga memperbarui versi model
```

Di macOS, LightGBM (hanya untuk backtest, tidak ikut ke image) butuh `brew install libomp`.

### Batasan

| Batasan | Akibat dan rencana |
|---|---|
| Tanggal dan kode cabang data latih dibuat tim DS | pola mingguan, musim, dan pembagian per cabang belum tentu sama dengan transaksi sebenarnya; uji ulang setelah aplikasi mengumpulkan 12–26 minggu transaksi sungguhan |
| Riwayat baru 52 minggu | musim ramai baru terlihat sekali; asumsi Nov–Mar perlu dipastikan ke pemilik toko (bisa diubah di `BULAN_RAMAI`, `asah_ai/model.py`) |
| Penjualan saat stok kosong tidak tercatat | prediksi ban yang sering kosong cenderung terlalu rendah |
| WAPE mingguan sekitar 48% | wajar untuk barang yang separuh minggunya tidak laku; kesalahan jumlah 12 minggu, dasar memesan, sekitar 16% |
| Data aplikasi dimulai dari nol | bulan-bulan pertama prediksi lebih kasar, dan faktor musim memakai rasio data DS sampai kedua musim terlihat |
| Minggu kosong diisi 0 oleh back-end | produk baru yang ditambahkan setelah toko mulai mencatat terlihat seperti produk yang tidak laku; prediksinya ditarik ke rata-rata dan menyesuaikan setelah beberapa minggu |
| Tidak ada efek Lebaran atau hari libur di data | model tidak memakainya |
| Pesanan dalam perjalanan belum dihitung | lihat catatan untuk back-end di [REST API](#rest-api) |
| Penjelasan ditulis saat prediksi dihitung (biasanya Senin) | kartu **Perkiraan habis** dihitung ulang dengan stok terbaru setiap dibuka, jadi tanggal di penjelasan bisa berbeda sampai prediksi diperbarui |
| Kualitas kalimat Gemini tidak dijamin 100% | pemeriksaan dibuat ketat; kalimat yang ragu diganti templat, jadi sebagian rekomendasi bisa tetap memakai templat |
| Tier gratis Gemini punya batas per menit dan per hari, dan datanya dipakai Google | yang dikirim hanya angka tanpa identitas produk; aktifkan billing kalau toko ingin data tidak dipakai Google |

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
| Notebook Wildan (`notebook-wildan`) dan Hanidura (`prediksi_stok.ipynb`, `model_prediksi_stok_hybrid-v2.ipynb`) | model pembanding dari anggota tim DS, diuji ulang dengan cara uji layanan | repo `muchammadwr/capstone-project-bejoban` dan notebook Colab Hanidura (tidak disalin ke repo ini) |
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

Skema ada di `prisma/schema.prisma`: 20 tabel dari ERD "Logical Database Draf 2" di Figma, ditambah
`model_forecast` dan `prediksi_mingguan`.

<details>
<summary><b>Daftar tabel</b></summary>
<br>

cabang, pengguna, kategori, produk, stok_cabang, barang_masuk, detail_barang_masuk, batch_stok, buku_stok,
transaksi, detail_transaksi, pengajuan_harga, riwayat_harga, peringatan_stok, stok_opname, detail_opname,
transfer_stok, rekomendasi_restock, log_aktivitas, kalender, model_forecast, prediksi_mingguan.

</details>

- Uang memakai `DECIMAL(12,0)` (rupiah tanpa sen), waktu disimpan UTC.
- Harga jual mengikuti batch (FIFO). Penjualan mengurangi `batch_stok.sisa` dari batch tertua, dan
  `stok_cabang.jumlah` harus sama dengan total sisa batch di cabang itu.
- Constraint `CHECK (sisa >= 0)` ditulis langsung di migration awal karena Prisma belum mendukung CHECK.
- Seed hanya berisi data contoh buatan (dua cabang, produk fiktif, tiga akun uji, penjualan dan prediksi contoh).

**Migration penting**

| Migration | Isi |
|---|---|
| `20261203025353_forecasting_dasar_hitung` | tabel `model_forecast` dan `prediksi_mingguan`, serta kolom dasar hitung di `rekomendasi_restock` (`model_id`, `rata_mingguan`, `lead_time_hari`, `safety_stock`, `dibuat`, `diperbarui`). Semua kolom baru boleh kosong, jadi data lama tidak rusak. Layanan AI mengisi struktur ini sesuai `KONTRAK-API-AI.md` tanpa migration tambahan |
| `20261214150000_nota_susulan` | metadata nota susulan dan indeks unik nomor manual per cabang, tanpa menghapus data lama |
| `20261217125640_pengguna_nama` | kolom `pengguna.nama` VARCHAR(60) yang boleh kosong; seed mengisi nama fiktif untuk tiga akun uji tanpa menimpa nama yang ada |
| `20261220113000_galat_http` | `log_aktivitas.pengguna_id` boleh kosong, dan indeks pada `aksi` dan `waktu` |

## Keputusan tim

| Tanggal | Keputusan |
|---|---|
| 23 Okt | Tanpa API AI eksternal untuk model prediksi (arahan AMA). Model dilatih sendiri oleh tim |
| 26 Okt | Next.js fullstack, Tailwind, MySQL. Fitur dibagi rata ke tiga FS. Database lewat migration di GitHub |
| 4 Nov | Harga jual per batch tanggal masuk (FIFO): stok lama tetap harga lama, batch baru memakai harga baru. Ubah harga batch butuh persetujuan owner |
| 4 Nov | Diskon add-on per nota: transaksi tetap jalan, owner menerima notifikasi untuk ditinjau. Fitur forecasting ditetapkan DS dan AE sebelum FS mengunci struktur data |
| 20 Des | Penjelasan rekomendasi restock memakai Gemini API, sesuai main quest Gen AI (fitur generatif dengan API proprietary). Gemini hanya merangkai angka model menjadi kalimat; kalau gagal, dipakai templat |
| – | Peran: DS membersihkan dan menganalisis data, AE mengolah model |

## Perlu diputuskan tim

1. Kasir sekarang memakai diskon per nota dengan pilihan persentase atau nominal rupiah, lalu masuk tinjauan owner.
   Selaraskan papan Draf 2 yang masih menggambarkan pengajuan diskon per item sebelum transaksi.
2. Database: ERD di Figma ditulis untuk PostgreSQL (`timestamptz`, `jsonb`, `uuid`), sedangkan keputusan 26 Okt
   adalah MySQL. Repo ini memakai MySQL, jadi tipe disesuaikan.
3. Satuan produk (karton, lusin, pcs) ada di rancangan Aira tetapi belum ada di ERD. Perlu tabel satuan atau konversi
   sebelum fitur produk dikerjakan.
4. Realtime: papan Draf 2 menyebut Socket.IO, repo ini memakai Server-Sent Events (satu arah, tanpa paket tambahan).
   Keduanya butuh server yang berjalan terus, jadi tetap perlu VPS, bukan Vercel serverless.
5. Granularitas, level, dan horizon prediksi, serta target akurasi final. AE sudah memakai usulan ini di layanan
   `ai/`: mingguan per produk per cabang, horizon 12 minggu, rentang 80 persen, dan akurasi WAPE dibanding rata-rata
   bergerak 4 minggu (hasil backtest 47,7% lawan 51,8%, rinciannya di [Layanan AI](#layanan-ai-prediksi-dan-restock)).
   Cara model menulis ke `prediksi_mingguan` dan `rekomendasi_restock` lewat API ada di
   [KONTRAK-API-AI.md](KONTRAK-API-AI.md), dan poin terbukanya sudah dijawab AE. Tinggal konfirmasi DS.
6. Pembagian area Aira dan Susanta di [Pembagian area dan pemilik](#pembagian-area-dan-pemilik).
7. Kasir memakai nomor TRX per cabang/hari WIB, diskon dibulatkan ke rupiah terdekat (setengah ke atas), dan void
   mengembalikan stok ke batch asal tanpa mengganti harga atau tanggal batch. Nota susulan hanya untuk penjualan yang
   belum tercatat; stok dikurangi saat input dari sisa batch yang sudah masuk pada waktu penjualan asli. Harga
   batch/jasa saat input perlu dicocokkan dengan nota asli. Persetujuan transfer stok masih perlu disepakati.
8. Dashboard owner (`/dashboard`, UC-09) menggunakan rekap laporan untuk penjualan dan mutasi per cabang. Rincian
   prediksi dan tindakan restock tersedia di `/forecasting`.
9. Pengelolaan pengguna sudah ada di `/pengguna` (owner) dan `/akun` (ganti sandi sendiri). Sandi minimal 8 karakter
   untuk akun baru dan sandi baru; form masuk tidak membatasi panjang supaya akun lama tetap bisa masuk.
10. Masuk memakai username karena tabel `pengguna` tidak punya kolom email, sedangkan Figma menulis email.

## Tim

Tim capstone **A26-CS233**, Program Asah 2026.

| Nama | Peran | ID | Bagian |
|---|---|---|---|
| Andrew Steine Christopher | Full-Stack | fs250b6y0191 | build dan tech stack, auth, stok real-time, forecasting |
| Gede Susanta Wijaya | Full-Stack | fs250b6y0659 | kasir, laporan, log aktivitas, dashboard |
| Aira Salsa Kusumadewi | Full-Stack | fs982b6x0118 | produk, barang masuk, harga, opname, peringatan stok |
| Bintang Yodisa Suta | AI Engineer | ae250b6y0349 | layanan AI: model prediksi, restock, Gemini, REST API |
| Muchammad Wildan Alkautsar | Data Scientist | ds809b6y1039 | data penjualan, model pembanding LightGBM |
| Hanidura Ayatulloh | Data Scientist | ds006b6y0710 | analisis data, model pembanding hibrida, dashboard |

## Lisensi

Dirilis dengan [lisensi MIT](LICENSE).
