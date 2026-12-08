# 2. Kategori, Produk, dan Satuan (Aira)

Branch: `fitur/produk-satuan` (dibuat dari `fitur/aira-fondasi`, karena PR #3 belum di-merge)
Tanggal: 6 Desember 2026
Acuan: `docs/prd/01-produk-kategori-satuan.md`

**Status:** fitur F1a selesai. Semua kriteria selesai di PRD 01 sudah diuji lewat HTTP ke server dev dengan MySQL lokal.
Tampilan belum dicek visual di peramban (lihat bagian 6).

---

## 1. Yang dibuat

| Bagian | File |
|---|---|
| Fungsi murni | `src/features/produk/server/satuan.ts`: `keSatuanDasar`, `pecahStok`, `saranKodeBerikutnya`, `prefixDariNamaKategori` |
| Skema Joi | `src/features/produk/skema.ts` (7 skema PRD + `skemaSatuanMasterUbah`, `skemaIdKategori`, `skemaFormSatuanProduk`) |
| Tipe DTO | `src/features/produk/tipe.ts` |
| Query | `server/query.ts` (kategori, satuan master, daftar produk + filter, saran kode, satuan produk), `server/query-detail.ts` (detail + batch aktif + status harga) |
| Aksi | `server/aksi-kategori.ts`, `server/aksi-produk.ts`, `server/aksi-satuan.ts`, helper `server/umum.ts` |
| API | 13 endpoint di `src/app/api/v1/{kategori,satuan,produk}` sesuai tabel PRD |
| Klien | `hooks.ts` (React Query + invalidasi realtime), `komponen/*` |
| Halaman | `/produk`, `/produk/baru`, `/produk/[id]` (tab Data, Satuan, Stok & batch), `/kategori` |
| Bersama | `src/lib/api-klien.ts` (`panggilApi`, `GalatKlien`), `src/components/penyedia-klien.tsx` (React Query + Toaster) |
| UI | `src/components/ui/native-select.tsx` disesuaikan dengan tema Figma (tinggi 40, radius 8, seperti `Input`; `size="lg"` 44 px). Sebelumnya masih gaya bawaan shadcn: pil, 36 px |
| Perbaikan fondasi | `src/components/ui/card.tsx`: padding 20 px dikembalikan ke keempat sisi `Card` (perilaku kartu lama Andrew). Card shadcn hanya memberi padding atas-bawah, sehingga isi di dashboard (placeholder), pengaturan, dan beranda menempel ke tepi. `CardHeader`, `CardContent`, dan `CardFooter` tidak lagi punya padding kiri-kanan sendiri |

Aturan penting yang dijalankan:
- Produk barang baru dibuat dalam satu transaksi: produk, satuan pcs, `stok_cabang` 0 di **semua** cabang (dengan batas minimum dari form), `riwayat_harga`, dan `log_aktivitas`. Produk jasa tidak mendapat satuan maupun stok.
- Baris stok 0 tidak lewat `mutasi.ts` karena jumlah stok tidak berubah (tidak perlu `buku_stok`).
- Admin yang mengirim `hargaAcuan` atau `aktif` mendapat 403 dan percobaannya dicatat di log. Owner yang mengubah harga acuan menambah baris `riwayat_harga`; harga batch tidak ikut berubah.
- Menonaktifkan produk yang masih punya stok ditolak dengan 422, dan `detail` berisi sisa per cabang (`{"Toko Utama":"8 pcs","Karanglo":"4 pcs"}`).
- Satuan produk: pcs wajib (isi 1, tidak bisa nonaktif), lusin selalu 12, karton > 1, satuan ganda 409. Satuan yang dibuang dari daftar dihapus bila belum pernah dipakai barang masuk, dan dinonaktifkan bila sudah.
- `margin` per batch hanya ada di respons owner.
- Setiap perubahan mengirim `master:berubah` setelah commit. Daftar dan detail produk melakukan invalidasi saat `master:berubah` dan `stok:berubah` masuk, serta saat koneksi pulih.

### Impor data Kasir Pintar (`prisma/impor-kasir-pintar.ts`)

Skrip sekali jalan untuk mengisi produk dari `data-asli/produk_kasir_pintar.json` (file di `.gitignore`, tidak di-commit):
`npx tsx prisma/impor-kasir-pintar.ts [lokasi-file.json]`.
- Membuat kategori yang belum ada (nama dicocokkan tanpa peduli huruf besar) dan produk lewat `simpanProdukBaru`, yaitu inti `buatProduk` yang dipindah ke `server/buat-produk-tx.ts` supaya API dan skrip memakai aturan yang sama.
- Stok awal: satu dokumen barang masuk per cabang (pemasok "Stok awal (Kasir Pintar)", nomor `BM-BTU-…`/`BM-KRG-…`), stok ditambah lewat `tambahStokBatch` milik Andrew. Harga jual batch = harga acuan. Harga beli yang kosong di data (59 produk barang) diperkirakan **80% harga acuan** (keputusan Aira); kodenya dicatat di `log_aktivitas` aksi `stok_awal_diimpor`.
- Aman diulang: produk yang sudah ada dilewati, dan dokumen stok awal hanya dilengkapi untuk produk yang belum tercatat. Kode yang sudah dipakai produk lain dengan nama berbeda dilaporkan sebagai bentrok dan tidak diimpor.
- Hasil di database lokal: 530 produk, 10 kategori, stok awal BTU 2.741 pcs dan KRG 2.160 pcs (angka demo dari file). Invarian stok cocok.
- Database lokal **tidak** di-reset (pilihan Aira), jadi 10 produk contoh seed tetap ada. Produk uji "BAN tes" yang tadinya berkode `BAN-0006` (bentrok dengan produk asli) diganti menjadi `TES-0001`, dan stok yang salah tempel di produk itu dibersihkan langsung di database lokal.

## 2. Keputusan dan perbedaan dari PRD

1. **Halaman `/kategori` tetap khusus owner** (sesuai `daftarHalaman` Andrew). PRD menyebut "admin lihat saja"; diputuskan Aira untuk tidak mengubah file Andrew. Admin tetap bisa membaca kategori lewat `GET /api/v1/kategori` untuk form produk.
2. **Notifikasi produk baru untuk owner** (permintaan Aira, tidak ada di PRD): event baru `produk:baru` ke ruang `owner` setiap admin membuat produk, ditampilkan sebagai toast. Hanya berjalan realtime: owner yang sedang tidak membuka aplikasi tidak menerima notifikasi itu, tetapi pembuatan produk tetap tercatat di `log_aktivitas`.
3. `skemaKategoriUbah` menerima `tipe` (PRD hanya `nama`/`aktif`), supaya aturan kategori 4 ("tipe terkunci bila sudah punya produk → 422") bisa dijalankan.
4. Pindah kategori produk ke kategori yang tipenya berbeda (barang ↔ jasa) ditolak 422, supaya baris stok tidak menggantung.
5. `PATCH /api/v1/satuan/:id` menerima `{ aktif: boolean }` (bentuknya tidak disebut di PRD).
6. `statusHarga` batch dihitung langsung di query detail produk (satu query untuk semua batch) dengan bentuk yang sama seperti kontrak `statusHargaBatch` di PRD 04. Fungsi `statusHargaBatch` sendiri dibuat nanti di fitur harga.
7. Tabel memakai `Table` shadcn biasa, bukan TanStack Table, karena filter dan halaman dikerjakan di server.
8. Tidak ada halaman untuk satuan master (PRD tidak meminta); owner mengelolanya lewat API.

## 3. File milik orang lain yang tersentuh (sudah disetujui Aira, kabari Andrew)

- `src/app/(aplikasi)/layout.tsx`: dibungkus `PenyediaKlien` (React Query + Toaster), dan `NotifikasiProdukBaru` dipasang untuk owner.
- `tests/halaman-dijaga.test.ts`: regex sekarang meng-escape semua karakter khusus. Sebelumnya `[ ]` pada `/produk/[id]` terbaca sebagai kelas karakter, sehingga halaman dinamis pasti gagal tes.
- `src/lib/area.ts`: teks `ringkas` `/produk` disesuaikan ("admin dan owner membuat dan mengubah produk; harga acuan dan status hanya owner").
- Komentar di `src/features/auth/peran.ts` ("Admin hanya melihat produk") **tidak** diubah, padahal sudah tidak sesuai. Perlu diperbarui Andrew.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test`: 88 lulus (24 di `tests/produk.test.ts`: `keSatuanDasar` termasuk `RangeError` untuk jumlah 0/-1/1.5 dan isi 0/1.5, `pecahStok`, `saranKodeBerikutnya`, `prefixDariNamaKategori`, skema produk).
- Uji HTTP ke server dev + MySQL lokal: 40 pemeriksaan lulus, mencakup semua kriteria PRD 01:
  - "oli" saat "Oli" ada → 409; admin buat kategori → 403; tanpa sesi → 401.
  - Produk barang baru: satuan pcs dan stok 0 di kedua cabang. Produk jasa tanpa satuan dan stok.
  - Admin ubah nama 200; admin kirim `hargaAcuan`/`aktif` → 403 dengan pesan PRD.
  - Nonaktifkan produk berstok → 422 dengan sisa per cabang.
  - Karton isi 0/1 → 422; lusin dua kali → 409; pcs nonaktif → 422; master pcs nonaktif → 422.
  - Karton 12 → 24 tidak mengubah `isi_satuan` detail barang masuk lama (diuji dengan dokumen barang masuk uji yang dihapus lagi). Karton yang sudah dipakai hanya dinonaktifkan, tidak dihapus.
  - Event SSE `master:berubah` dan `produk:baru` diterima owner saat admin membuat produk.
  - Halaman: admin membuka `/kategori` → 403; `/produk`, `/produk/baru`, `/produk/[id]` dirender.
- Belum ada tes database otomatis: modul aksi memakai `server-only`, dan `DATABASE_URL_UJI` belum diisi. Uji HTTP di atas dijalankan dengan skrip sementara di luar repo.

## 5. Data uji di database lokal

Uji HTTP meninggalkan beberapa kategori dan produk uji di database lokal `asah` (nama `Oli…`, `Jasa…`, `Coba1`, `SSE-…`). Bersihkan dengan `npm run db:reset` bila perlu.

## 6. Selanjutnya

1. Cek tampilan di peramban (360 px dan desktop): daftar produk, form baru, tiga tab detail, dialog kategori, dan toast notifikasi owner.
2. PR `fitur/produk-satuan` ke `main` setelah PR #3 di-merge (atau sebutkan di PR bahwa branch ini berbasis `fitur/aira-fondasi`).
3. Fitur berikutnya: `03` fungsi inti `evaluasiPeringatan` di `fitur/peringatan-stok`.
4. Menu admin belum punya tautan ke `/produk` (sidebar Andrew); halaman bisa dibuka lewat URL.

## 7. Revisi 6 Desember 2026: produk hanya dikelola owner

Keputusan tim (dikonfirmasi Aira): **admin tidak boleh menambah atau mengubah produk**, termasuk satuannya. Admin hanya
melihat daftar dan detail. Ini menggantikan "admin boleh membuat dan mengubah produk, kecuali harga acuan dan status".

- API khusus owner (`wajibPeran("owner")`, admin → 403): `POST /api/v1/produk`, `PATCH /api/v1/produk/:id`,
  `PUT /api/v1/produk/:id/satuan`, `GET /api/v1/produk/kode-berikutnya`. GET daftar, detail, dan satuan tetap untuk semua.
- `aksi-produk.ts`: pemeriksaan "field khusus owner" dan event `produk:baru` dihapus, karena admin tidak lagi bisa
  membuat produk. `NotifikasiProdukBaru` dihapus beserta pemasangannya di `layout.tsx` dan tipe event di
  `realtime-tipe.ts` (keputusan nomor 2 di atas tidak berlaku lagi).
- Halaman `/produk/baru` khusus owner: entri baru di `daftarHalaman` (`src/features/auth/peran.ts`, file Andrew,
  sebelum `/produk`). Admin yang membuka alamat itu mendapat 403.
- Tampilan: tombol "Tambah produk" dan "Kelola kategori" hanya untuk owner. Admin melihat tab Data dan Satuan sebagai
  tampilan baca saja (`komponen/info-produk.tsx`), bukan form.
- `src/lib/area.ts`: teks `ringkas` `/produk` diperbarui.
- Hasil uji: lint, typecheck lulus; `npm test` 122 lulus (tambah 2 tes `bolehBukaHalaman` untuk `/produk/baru`).
  Uji HTTP ke server dev 13/13 lulus: admin POST, PATCH, PUT satuan, kode berikutnya → 403 dan data tidak berubah;
  admin GET daftar dan detail → 200; owner tetap 201/200; halaman `/produk/baru` admin 403, owner 200.
