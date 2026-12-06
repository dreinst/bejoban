# 5. Peringatan Stok: API, Halaman, Batas Minimum, Lonceng (Aira)

Branch: `fitur/peringatan-stok` (lanjutan dari `3-peringatan-inti.md`)
Tanggal: 6 Desember 2026
Acuan: `docs/prd/03-peringatan-stok.md`

**Status:** PRD 03 selesai (tahap 2 dari 2). API dan alur realtime sudah diuji lewat tes database dan HTTP ke server
dev. Tampilan belum dicek visual di peramban (lihat bagian 6).

---

## 1. Yang dibuat

| Bagian | File |
|---|---|
| Tipe dan skema | `tipe.ts`; `skema.ts`: `skemaBatasMinimum`, `skemaFilterPeringatan`, `galatIsianBatas` (cek isian form) |
| Query | `server/query.ts`: `daftarPeringatan`, `ringkasanPeringatan`, `daftarBatas` |
| Simpan batas | `server/batas-tx.ts` (`simpanBatasTx`, tanpa `server-only`, dipakai aksi dan tes), `server/aksi.ts` (`simpanBatasMinimum`) |
| API | `GET /api/v1/peringatan`, `GET /api/v1/peringatan/ringkasan`, `GET/PUT /api/v1/peringatan/batas` |
| Klien | `hooks.ts` (query, mutasi, penyegaran realtime, sorotan peringatan baru) |
| Komponen | `kartu-peringatan.tsx`, `layar-peringatan.tsx`, `baris-batas.tsx`, `layar-batas.tsx`, `lonceng-peringatan.tsx` (`LoncengPeringatan`, `PemberitahuanPeringatan`) |
| Halaman | `/peringatan` (placeholder diganti), `/peringatan/batas` (baru, khusus owner) |

Cara kerja:
- **Daftar**: admin selalu dibatasi ke cabangnya oleh server, termasuk bila mengirim `cabangId` lain. `jumlah` dibaca
  dari `stok_cabang` saat ini. `stokCabangLain` diambil dengan satu query untuk semua produk di halaman itu. Riwayat
  (`ditutup`) hanya mencakup 30 hari terakhir dan diurutkan dari yang terakhir ditutup.
- **Simpan batas** (satu transaksi): cek produk (tidak ada / jasa / belum punya stok cabang → 422 per baris), lalu
  kunci semua baris `stok_cabang` produk itu dengan `FOR UPDATE` (urut produk lalu cabang, sama dengan barang masuk).
  Hanya baris yang batasnya berubah yang ditulis dan dievaluasi dengan `evaluasiPeringatan`. Event dikirim route
  handler setelah commit. `log_aktivitas` `batas_minimum_diubah` dicatat bila ada yang berubah.
- **`/peringatan`**: tab Aktif dan Riwayat, kartu (produk, badge cabang, stok vs batas, waktu relatif dan WIB, stok
  cabang lain, tombol "Catat barang masuk" ke `/barang-masuk/baru?produkId=`). Owner mendapat filter cabang (dengan
  jumlah aktif per cabang) dan tombol "Atur batas minimum". Peringatan baru dari event disorot 4 detik.
- **`/peringatan/batas`**: daftar produk barang aktif dengan pencarian dan filter kategori di klien, stok tiap cabang
  (oranye bila sudah di bawah batas), dan input batas. Bilah simpan di bawah menampilkan jumlah perubahan. Isian tidak
  sah ditandai per baris dan tombol simpan dimatikan. Yang dikirim hanya baris yang berubah.
- **Lonceng**: ikon `BellIcon` (lucide) dengan jumlah aktif dari `/ringkasan`, di sidebar desktop (sebelah logo) dan
  bilah atas HP (sebelah tombol menu). `PemberitahuanPeringatan` dipasang sekali di sidebar: toast "Stok X di Y tinggal
  N" saat `peringatan:baru`, dan memuat ulang ringkasan saat peringatan dibuka/ditutup atau koneksi pulih.

## 2. Keputusan dan perbedaan dari PRD

1. **Toast memakai `toast.add` dari `@/components/ui/toast` (Base UI), bukan `sonner`.** PRD menyebut sonner, tetapi
   kerangka aplikasi sudah memasang `Toaster` Base UI di `PenyediaKlien` dan seluruh kode yang ada memakainya. Memakai
   sonner berarti memasang `Toaster` kedua.
2. **Lonceng dipasang di sidebar milik Andrew** (opsi a, disetujui Aira). Toast harus muncul di semua halaman, jadi
   pendengarnya perlu ada di kerangka. Lonceng juga menjadi jalan masuk owner ke `/peringatan`, karena menu owner di
   `peran.ts` tidak memuat halaman itu.
3. **Mengubah batas tidak lewat `mutasi.ts`/`jalankanMutasi`**, karena jumlah stok tidak berubah dan tidak ada baris
   `buku_stok`. Baris `stok_cabang` tetap dikunci `FOR UPDATE` sebelum diubah.
4. **Batas per produk saat ditampilkan** = batas terbesar di antara cabangnya. Setelah disimpan dari UI, nilainya selalu
   sama di semua cabang.
5. **Daftar batas** hanya memuat produk barang yang **aktif**, dan pencarian/filternya dilakukan di klien (sekali muat,
   tanpa halaman). Simpan massal tetap dibatasi 500 baris oleh skema.
6. Produk barang yang belum punya baris `stok_cabang` sama sekali ditolak 422. Ini tidak terjadi untuk produk yang
   dibuat lewat aplikasi, karena `buatProdukTx` membuat baris untuk semua cabang.
7. Dokumentasi Context7: date-fns 4 (`formatDistanceToNow` dengan locale `id`). Tipe `Tabs` Base UI
   (`onValueChange`) dan `Joi.array<T>()` dibaca langsung dari `node_modules`.

## 3. File milik orang lain yang tersentuh

- `src/features/auth/peran.ts` (Andrew): `{ jalur: "/peringatan/batas", peran: OWNER }` sebelum `/peringatan`, polanya
  sama dengan `/produk/baru`.
- `src/components/kerangka/sidebar.tsx` (Andrew): impor dan pasang `LoncengPeringatan` (desktop dan HP) serta
  `PemberitahuanPeringatan` (sekali). Bilah atas HP kini membungkus lonceng dan tombol menu dalam satu `div`.

Andrew perlu dikabari di PR.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 112 lulus, 0 gagal. Termasuk `tests/peringatan-skema.test.ts` (13 kasus: skema batas, filter,
  `galatIsianBatas`, hak akses `/peringatan` dan `/peringatan/batas`).
- `tests/peringatan-batas-db.test.ts` (5 kasus) dan `tests/peringatan-db.test.ts` (7 kasus) dijalankan ke MySQL lokal
  (`DATABASE_URL_UJI` diisi dengan `DATABASE_URL`). Semuanya lulus:
  - stok 3, batas 2 → 5: batas berubah di kedua cabang, peringatan hanya dibuka di cabang yang menipis;
  - batas sama dikirim ulang → tidak ada perubahan dan tidak ada event;
  - batas 0 → peringatan ditutup;
  - produk jasa bersama produk barang → 422 `1.produkId` dan tidak ada yang tersimpan; produk tidak ada → 422.
- Uji HTTP ke server dev (skrip sementara di luar repo, token dibuat dengan `buatToken`): 23 pemeriksaan lulus.
  - Tanpa sesi → 401; admin `GET`/`PUT /batas` → 403; `PUT` daftar kosong dan `status=semua` → 422.
  - Owner mengubah batas AKI-0001 menjadi 3 (stok Karanglo 3): owner dan admin Karanglo menerima `peringatan:baru`
    lewat SSE, admin Toko Utama tidak. Ringkasan owner bertambah 1; ringkasan admin hanya berisi cabangnya.
  - Item daftar sesuai bentuk PRD (jumlah, batas, `stokCabangLain` Toko Utama). Admin Toko Utama dengan `cabangId=2`
    tetap hanya melihat cabangnya. Filter cabang owner dan pencarian kode berfungsi.
  - Batas dikembalikan → `peringatan:ditutup` diterima dan peringatan muncul di riwayat.
  - Halaman `/peringatan` (owner, admin) dan `/peringatan/batas` (owner) → 200. Admin ke `/peringatan/batas` → 403
    dengan halaman "Akses ditolak", sama seperti `/produk/baru` dan `/kategori`.
- Data uji dibersihkan: batas AKI-0001 kembali 2, peringatan dan log uji dihapus.

## 5. Kriteria selesai PRD 03

- [x] Peringatan muncul dan tertutup mengikuti stok (diuji lewat `evaluasiPeringatan` dan barang masuk; kasir belum ada).
- [x] Stok 3, batas 2 → 5 → peringatan muncul tanpa transaksi (tes database dan HTTP).
- [x] Batas 0 → peringatan aktif tertutup.
- [x] Dua perubahan stok paralel → satu peringatan aktif (`peringatan-db.test.ts`).
- [x] Admin hanya melihat cabangnya; `PUT /batas` oleh admin → 403.
- [x] Unit test `putuskanPeringatan` (tahap 1).
- [ ] Tampilan 360 px dan desktop belum dicek visual.

## 6. Selanjutnya

1. Cek tampilan di peramban (360 px dan desktop): kartu peringatan, tab, halaman batas dengan bilah simpan, lonceng di
   bilah atas HP. Sekalian cek tampilan barang masuk yang juga belum dicek.
2. Commit di `fitur/peringatan-stok`, lalu gabungkan ke `fitur/barang-masuk` supaya urutan PR tetap
   fondasi → produk → peringatan → barang masuk.
3. Kabari Andrew tentang `peran.ts` dan `sidebar.tsx`, dan Susanta tentang kontrak `evaluasiPeringatan`.
