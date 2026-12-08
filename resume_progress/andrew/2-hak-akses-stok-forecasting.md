# 2. Hak Akses, Stok Real-time, Forecasting (Andrew)

PR #2 `fitur/andrew` → `main` (merge `1b966d1`)
Commit:
- `6539a6c` Masuk dan hak akses per peran
- `2f30718` Stok lintas cabang real-time dan mesin FIFO
- `c5fa4e0` Forecasting dan restock untuk owner, dengan data contoh
- `57a7e5e` README: cara memakai hak akses, mesin stok, real-time, dan forecasting

Tanggal: 3 Desember 2026

**Status:** masuk dan hak akses, stok lintas cabang real-time (dengan rincian batch FIFO), dan forecasting
untuk owner sudah jalan. Angka forecasting masih data contoh sampai model DS dan AE siap. Area lain masih placeholder.

---

## 1. Yang berubah sejak setup awal

### Dependensi baru
| Paket | Versi | Fungsi |
|---|---|---|
| jose | 6.x | Token sesi (JWT) di cookie |

Tes memakai `node:test` bawaan Node lewat `tsx` (`npm test`), tanpa framework tambahan.

### Skrip npm baru
| Skrip | Fungsi |
|---|---|
| `npm test` | Tes unit: hak akses, FIFO, batas percobaan masuk, hitungan forecasting, penjaga halaman |
| `npm run simulasi:stok` | Ubah stok contoh dari terminal untuk mencoba tampilan real-time |

### `.env` baru
`SESSION_SECRET` wajib diisi (string acak minimal 32 karakter, perintah pembuatnya ada di `.env.example`).
Opsional: `DATABASE_URL_UJI` untuk tes database (jangan database produksi).

### Struktur folder
```
src/
├── proxy.ts                     # penjaga lapis pertama: cek cookie sesi + peran sebelum render
├── app/
│   ├── masuk/                   # halaman masuk (sudah berisi)
│   ├── (aplikasi)/              # semua halaman yang butuh login, pakai kerangka sidebar
│   │   ├── layout.tsx
│   │   ├── stok/, forecasting/, pengaturan/, akses-ditolak/   # sudah berisi
│   │   └── produk, kategori, barang-masuk, harga, opname, peringatan,
│   │       kasir, laporan, log, dashboard      # masih placeholder
│   └── api/
│       ├── stok/siaran/         # SSE stok real-time
│       ├── stok/produk/[produkId]/  # rincian batch per produk
│       └── forecasting/csv/     # ekspor CSV
├── components/
│   ├── ikon.tsx
│   └── kerangka/                # sidebar, indikator koneksi
├── features/
│   ├── auth/                    # peran.ts, sesi.ts, dijaga.tsx, aksi.ts, token.ts, batas-percobaan.ts
│   ├── stok/                    # mutasi.ts, jalankan.ts, fifo.ts, realtime.tsx, layar-stok.tsx, ...
│   └── forecasting/             # hitung.ts, query.ts, grafik.tsx, layar-forecasting.tsx
└── lib/format.ts                # rupiah, angka, tanggal (WIB)
tests/                           # 5 file tes
scripts/simulasi-stok.ts
prisma/seed-contoh-andrew.ts     # stok, penjualan, dan forecasting contoh
```

---

## 2. Masuk dan hak akses

- Masuk memakai **username** (tabel `pengguna` tidak punya kolom email).
- Peran: `owner` dan `admin` (admin terikat ke satu cabang).
- Beranda sesudah masuk: owner ke `/dashboard`, admin ke `/kasir`.
- Batas percobaan masuk untuk mencegah tebak sandi.
- Penjagaan berlapis:
  1. `src/proxy.ts` menolak dari token sebelum halaman dirender.
  2. `<Dijaga jalur="...">` memeriksa ulang ke database.
  3. Server action memeriksa sendiri lewat `wajibAksi(...)`. Kalau ditolak, dicatat `aksi_ditolak` di log.

Hak buka halaman (`daftarHalaman` di `src/features/auth/peran.ts`):

| Semua peran | Owner saja |
|---|---|
| `/kasir`, `/stok`, `/barang-masuk`, `/opname`, `/peringatan`, `/harga`, `/produk` | `/dashboard`, `/forecasting`, `/pengaturan`, `/kategori`, `/laporan`, `/log` |

Halaman baru **wajib** didaftarkan di `daftarHalaman` dan dibungkus `<Dijaga>`.
`tests/halaman-dijaga.test.ts` gagal kalau lupa.

## 3. Stok lintas cabang real-time dan mesin FIFO

- `/stok`: satu tabel stok dua cabang, berubah sendiri tanpa refresh. Ada drawer rincian batch per produk.
- Semua perubahan stok **wajib** lewat `src/features/stok/mutasi.ts` di dalam `jalankanMutasi(...)`:
  - `kurangiStokFifo`: dipakai kasir. Memotong batch tertua, mengembalikan potongan per batch + harganya.
  - `tambahStokBatch`: dipakai **barang masuk**. Membuat batch baru, menambah `stok_cabang`, menulis `buku_stok`.
  - Keduanya mengunci baris, cek invarian (`stok_cabang.jumlah` = total sisa batch), dan menolak admin
    yang mengubah cabang lain.
- Jangan tulis `stok_cabang` atau `batch_stok` langsung, karena layar real-time membaca `buku_stok`.
- Real-time memakai **Server-Sent Events** (`/api/stok/siaran`), bukan Socket.IO. Pemantau membaca
  `buku_stok` baru tiap 300 ms. Butuh server yang hidup terus (VPS), tidak cocok untuk serverless.

## 4. Forecasting dan restock (owner)

- Halaman pindah ke **`/forecasting`** (bukan `/dashboard` lagi). `/dashboard` (UC-09) masih placeholder.
- Membaca 3 tabel yang nanti diisi model DS dan AE: `model_forecast`, `prediksi_mingguan`, `rekomendasi_restock`.
- Kalau `model_forecast` kosong, tampil "Model prediksi belum siap".
- Seed mengisi data contoh (model `contoh-seed`, `contoh = true`). Bisa ekspor CSV.

## 5. Database

Migration baru `20261203025353_forecasting_dasar_hitung`:
- Tabel baru `model_forecast` dan `prediksi_mingguan` (total sekarang **22 tabel**, 12 enum).
- Kolom dasar hitung di `rekomendasi_restock`: `model_id`, `rata_mingguan`, `lead_time_hari`,
  `safety_stock`, `dibuat`, `diperbarui`. Semua boleh kosong.

---

## 6. Yang perlu diperhatikan

1. Penamaan branch: README mencontohkan `fitur/<nama-fitur>` (misalnya `fitur/kasir-transaksi`),
   sedangkan PR ini memakai `fitur/andrew`.
2. Pemilik `/dashboard` tidak konsisten: `src/lib/area.ts` menulis Andrew, README menulis "perlu diputuskan".
3. Daftar "Perlu diputuskan tim" di README nomornya tidak urut (1–5, 8–10, lalu 6–7).
4. Belum ada: pengelolaan pengguna (tambah akun, reset sandi), tabel satuan produk, dashboard owner.
5. Untuk fitur barang masuk (Aira): halaman `/barang-masuk` tinggal mengganti `AreaPlaceholder` di dalam
   `<Dijaga>`, dan penambahan stok wajib memakai `tambahStokBatch`.
