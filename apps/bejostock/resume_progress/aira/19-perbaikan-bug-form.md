# 19. Perbaikan Bug Form setelah Tersimpan (Aira)

Branch: `fitur/perbaikan-bug-form` (dari `main` `3b1eac8`)
Tanggal: 20 Desember 2026
Acuan: temuan Aira di form pengajuan harga

**Status:** selesai, menunggu review Andrew. Tidak bergantung pada PR #27.

---

## 1. Yang diperbaiki

Penyebab: `cacheComponents` membuat Next.js 16 menyimpan halaman yang ditinggalkan, termasuk state dan isi form
(dokumentasi Next.js "Preserving UI state", dicek lewat Context7).

| Form | Sebelum | Sesudah |
|---|---|---|
| Pengajuan harga (`form-ajukan-harga.tsx`) | Isian lama muncul lagi setelah terkirim; dua klik cepat mengirim 2 permintaan | Form kosong; hanya 1 permintaan |
| Barang masuk (`form-barang-masuk.tsx`) | Ringkasan dokumen lama muncul dan tombol Simpan tidak merespons sampai halaman dimuat ulang | Form kosong; dokumen berikutnya bisa disimpan |
| Tambah produk (`form-produk-baru.tsx`) | Form tidak dikosongkan setelah tersimpan; tanpa pencegah klik ganda | Form kosong; hanya 1 permintaan |

## 2. Keputusan

1. Form dibuat ulang lewat `key` setelah tersimpan, bukan `reset()`. Saat dicoba, `reset()` membuat angka pertama di
   kolom Harga acuan ditolak ("harus angka bulat") sampai diketik ulang.
2. Form hanya dikosongkan setelah berhasil. Draf yang belum dikirim dan isian saat server menolak tetap ada.

## 3. File milik orang lain yang tersentuh

Tidak ada. Tidak ada perubahan skema, API, atau dependensi.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- Seluruh tes dengan `asah_uji`, berurutan: 370 lulus, 0 gagal.
- Chrome headless 1280 px di server dev, respons simpan ditiru (data lokal tidak berubah). Di ketiga form: galat server
  mempertahankan isian, klik ganda mengirim 1 permintaan, form kosong saat dibuka lagi, dan simpan kedua berhasil.
  Di pengajuan harga juga: draf tetap ada setelah pindah halaman, dan tombol kembali browser menampilkan form kosong.
- **Belum:** tes otomatis di repo (belum ada alat tes komponen), hasil build produksi, dan ponsel sungguhan.
