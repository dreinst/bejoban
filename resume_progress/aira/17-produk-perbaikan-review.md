# 17. Perbaikan Produk/Kategori dari Review #16 (Aira)

Branch: `fitur/produk-perbaikan-review` (dari `main` `0855ac8`, setelah #14–#16 masuk)
Tanggal: 17 Desember 2026
Acuan: `11-redesign-fondasi-produk.md`, review Andrew di PR #16, temuan Andrew di PR #21 (`dirtyFields`)

**Status:** selesai, PR #23 (https://github.com/kimhan25/capstone-asah/pull/23) menunggu review Andrew. Tidak bergantung pada PR #17–#22.

---

## 1. Yang diubah

| Bagian | Perubahan |
|---|---|
| Ubah kategori (`dialog-kategori.tsx`) | **Bug:** mengubah nama atau tipe kategori menampilkan "Kategori tersimpan" tetapi tidak mengirim apa pun ke server. Penyebabnya `formState.dirtyFields` dibaca hanya di handler simpan; react-hook-form membungkus `formState` dengan Proxy dan hanya memantau nilai yang dibaca saat render (dicek di dokumentasi lewat Context7). Sekarang perubahan dihitung dengan membandingkan nilai form dengan nilai awal kategori (`perubahanKategori`), sama dengan perbaikan Andrew di form pengguna (#21). |
| Pesan kategori kosong (`skema.ts`) | Kategori yang dibiarkan kosong bernilai `undefined` sehingga kena `any.required` ("Kategori wajib diisi"). `PESAN_KATEGORI` sekarang juga memetakan `any.required` ke "Kategori wajib dipilih" (review #16 nomor 1). |
| Label stok (`sel-stok.tsx`) | Badge "Habis"/"Menipis" mengikuti `menipis` dari server (batas minimum di atas 0 dan stok tidak melebihinya). Produk dengan batas minimum 0 tidak dipantau, jadi tanpa label walau stoknya 0; sama dengan saklar "Hanya stok menipis" dan halaman peringatan (review #16 nomor 2, keputusan Aira). |
| Tombol "Kelola kategori" (`layar-produk.tsx`) | `border-orange-200` dan `hover:bg-orange-200/50` diganti token `border-accent-line` dan `hover:border-accent` supaya ikut mode gelap (review #16 nomor 3). |
| Kotak cari produk (`saringan-produk.tsx`) | Placeholder "Cari kode, nama, merek" (yang lebih panjang terpotong di 360 px); `aria-label` menyebut semua kolom yang dicari server: kode, nama, merek, ukuran, barcode (review #16 nomor 4). |
| Tes (`tests/produk.test.ts`) | Kategori kosong dan kategori bukan angka sama-sama berpesan "Kategori wajib dipilih". Tes gagal sebelum perbaikan skema ("Kategori wajib diisi"). |

## 2. Keputusan

1. Ubah produk (`tab-data-produk.tsx`) memakai pola `dirtyFields` yang sama tetapi **tidak kena**: diuji klik, perubahan
   merek terkirim (`PATCH {"merek":"GS AstraX"}`) dan tersimpan. Formnya memakai `values` + `keepDirtyValues`, sehingga
   tidak diubah di PR ini.
2. Badge "Habis" untuk batas minimum 0 sebelumnya sengaja ditampilkan (komentar lama: kasir tetap perlu tahu barang
   kosong). Aira memilih menyamakan dengan server.
3. Catatan review #14 (jeda 300 ms refetch peringatan, dua tes peringatan, tab, label badge) **tidak** di PR ini:
   `lonceng-peringatan.tsx` dan `tests/peringatan-baca-db.test.ts` ikut diubah PR #17, jadi dikerjakan setelah
   #17–#20 masuk supaya tidak bentrok.

## 3. File milik orang lain yang tersentuh

Tidak ada.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test`: 229 lulus, 0 gagal. Seluruh tes dengan database uji `asah_uji`, berurutan: 300 lulus, 0 gagal, 0 dilewati.
- Uji klik Chrome headless (owner): sebelum perbaikan, ubah kategori "Aki" → "Aki uji" tidak mengirim PATCH dan nama
  tetap "Aki" setelah dimuat ulang. Sesudah perbaikan, `PATCH /api/v1/kategori/26 {"nama":"Aki uji"}` terkirim dan
  tersimpan. Nama dikembalikan ke "Aki"; merek produk 1977 yang diubah saat uji dikembalikan ke "GS Astra".
  Keempat simpan uji (kategori dua kali, produk dua kali) tercatat di log aktivitas database dev.
- `/produk` 1280 px terang dan gelap, 360 px: tanpa luapan horizontal, placeholder utuh.
- **Belum:** badge untuk stok 0 dengan batas 0 tidak terlihat di data contoh (tidak ada produk seperti itu).

## 5. Selanjutnya

1. Setelah #17–#20 masuk: PR kecil untuk catatan review #14.
2. Setelah #18, #20, dan #21 masuk: ganti tampilan username menjadi `namaTampil` di harga dan opname.
