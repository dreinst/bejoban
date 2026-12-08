# 3. Peringatan Stok: Fungsi Inti (Aira)

Branch: `fitur/peringatan-stok` (dibuat dari `fitur/produk-satuan`, karena PR #3 dan #4 belum di-merge)
Tanggal: 6 Desember 2026
Acuan: `docs/prd/03-peringatan-stok.md` bagian "Fungsi inti"

**Status:** tahap 1 dari 2 selesai. Hanya fungsi inti dan tesnya. Halaman `/peringatan`, batas minimum, API, dan
lonceng dikerjakan setelah `02` barang masuk, di branch yang sama.

---

## 1. Yang dibuat

| Bagian | File |
|---|---|
| Fungsi inti | `src/features/peringatan/server/evaluasi.ts`: `putuskanPeringatan` (murni) dan `evaluasiPeringatan(tx, stokCabangId)` |
| Unit test | `tests/peringatan.test.ts` (8 kasus) |
| Tes database | `tests/peringatan-db.test.ts` (7 kasus, hanya jalan bila `DATABASE_URL_UJI` diisi) |

Cara kerja `evaluasiPeringatan`:
- Membaca `jumlah`, `batasMinimum`, dan nama produk dari baris `stok_cabang`, lalu mencari peringatan `aktif`.
- `buka`: membuat `peringatan_stok` (`aktif`, `jumlahSaatItu = jumlah`) dan mengembalikan event `peringatan:baru`.
- `tutup`: mengubah status menjadi `ditutup`, mengisi `ditutup = now()`, dan mengembalikan event `peringatan:ditutup`.
- `tetap`: mengembalikan `[]`.
- Event dikirim ke `cabang:<id>` dan `owner`. Fungsi ini tidak memanggil `kirimSemua`; pemanggil mengirimnya setelah commit.
- Baris `stok_cabang` yang tidak ada → `GalatApi` 404.
- JSDoc menegaskan bahwa pemanggil wajib mengunci baris `stok_cabang` dengan `FOR UPDATE` lebih dulu. Kunci itu yang
  menjaga agar hanya ada satu peringatan aktif per produk per cabang.

## 2. Keputusan dan perbedaan dari PRD

1. Tanda tangan sama persis dengan PRD. File ini sengaja tanpa `"server-only"` (seperti `mutasi.ts`) supaya bisa
   diuji dengan `node:test` dan dipakai skrip.
2. `tambahStokBatch` dan `kurangiStokFifo` milik Andrew tidak mengembalikan `stokCabangId`. Pemanggil (barang masuk,
   opname, kasir) perlu mencarinya sendiri lewat `produkId` + `cabangId` di dalam transaksi yang sama. File Andrew
   tidak diubah.
3. Context7 hanya punya dokumentasi Prisma versi baru (`db.transaction`, `tx.orm`), bukan Prisma 7. Kode mengikuti
   API Prisma 7 yang sudah dipakai di `mutasi.ts` dan `stok-db.test.ts`.

## 3. File milik orang lain yang tersentuh

Tidak ada.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 96 lulus, 0 gagal (termasuk 8 kasus `putuskanPeringatan`, yang mencakup keempat baris tabel keputusan,
  batas 0, dan stok tepat sama dengan batas). Tes database dilewati karena `DATABASE_URL_UJI` kosong.
- `tests/peringatan-db.test.ts` dijalankan sekali ke MySQL lokal (`DATABASE_URL_UJI` diisi dengan `DATABASE_URL`):
  7 lulus. Kasus yang diuji: buka saat stok tepat di batas (isi event dan ruang dicek), tidak ada peringatan kedua,
  tutup saat stok naik ke 10, batas 2 → 5 saat stok 3, batas 0 menutup peringatan, dan dua pengurangan paralel →
  hanya satu peringatan aktif. Produk uji terhapus lagi (dicek: 0 sisa).

## 5. Selanjutnya

1. `02` barang masuk di `fitur/barang-masuk` (dari branch ini): setelah `tambahStokBatch`, cari `stokCabangId`, panggil
   `evaluasiPeringatan`, lalu kirim eventnya setelah commit.
2. Kembali ke `fitur/peringatan-stok` untuk sisa `03`: API, halaman `/peringatan` dan `/peringatan/batas`, serta
   `LoncengPeringatan`.
3. Beri tahu Susanta (kasir, void, transfer) tentang kontrak `evaluasiPeringatan`: kunci baris lebih dulu, lalu kirim
   event setelah commit.
