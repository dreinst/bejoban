# Perbaikan halaman nota dan penguncian batch void

Tanggal: 17 Desember 2026. Lanjutan catatan Andrew untuk PR #13, di atas perbaikan UUID dan batas tanggal pada `d1b544d`.

## Poin 5: halaman nota tidak ditemukan

- Menambahkan `kasir/transaksi/not-found.tsx` dengan judul "Nota tidak ditemukan" dan tautan kembali ke riwayat transaksi.
- Pesan yang sama dipakai untuk ID tidak valid, nota yang tidak ada, dan nota cabang lain. Pembatasan cabang pada query dan API tetap berlaku; halaman tidak mengungkap apakah nota cabang lain memang ada.
- Pemeriksaan HTTP pada build produksi lokal menguji ketiga kasus tersebut: pesan Indonesia dan tautan kembali muncul, nomor nota cabang lain tidak terkirim.

## Poin 6: void dengan banyak batch historis

- Sebelumnya jalur void meminta seluruh batch produk/cabang, termasuk seluruh riwayat batch kosong.
- Kini void memuat dan mengunci batch bersisa serta batch asal nota yang dikembalikan, termasuk batch asal yang sudah bersisa 0. Batch historis kosong yang tidak terkait nota dikecualikan.
- Batch aktif tetap diperlukan untuk memeriksa kesesuaian total sisa batch dengan `stok_cabang`. Urutan kunci stok cabang lalu batch FIFO dipertahankan. Pengembalian stok tetap ke batch asal, dengan harga dan tanggal batch tetap.
- Regresi MySQL menyiapkan 500 batch historis kosong, satu batch asal yang habis setelah dijual, dan batch lain yang masih bersisa. Pada kode lama, transaksi lain gagal mengunci batch historis dengan galat NOWAIT 3572 selama void berjalan. Setelah perbaikan, batch historis itu dapat dikunci, sedangkan batch asal tetap menolak penguncian NOWAIT sampai void selesai.
- Uji memakai `ReadCommitted`, sama dengan `jalankanMutasi`. Tidak ada index/migration baru; perbaikan mengurangi batch yang dimuat dan dipertahankan kuncinya, bukan menjanjikan query tanpa pemindaian riwayat.
- Regresi juga membuktikan stok tidak konsisten tetap ditolak tanpa mutasi. Tes void paralel, pengembalian tepat sekali, harga batch, serta hak akses cabang tetap lulus.

## Status seluruh catatan Andrew

| Poin | Status |
|---|---|
| 1. UUID pada HTTP/IP lokal | Selesai pada `d1b544d`; ikut dalam ZIP gabungan terbaru. |
| 2. Usia nota susulan | Selesai: maksimal 30 x 24 jam ke belakang, bukan masa depan; ikut ZIP gabungan. |
| 3. Tanggal nomor nota dan buku stok susulan | Menunggu keputusan tim. Perilaku sekarang: tanggal pencatatan; waktu penjualan asli tersimpan terpisah dan dipakai laporan penjualan/forecasting. |
| 4. Diskon 100% atau total Rp0 | Menunggu keputusan tim. Perilaku sekarang tetap menerima persen 100% atau nominal penuh dengan alasan dan tinjauan owner. |
| 5. Halaman 404 Indonesia | Selesai pada perubahan ini. |
| 6. Penguncian batch void | Selesai pada perubahan ini dengan pengecualian batch historis kosong yang tidak terkait nota. |

## Verifikasi

- Seluruh suite: **298 tes lulus, 0 gagal, 0 dilewati**, menggunakan MySQL lokal sementara port 3308.
- ESLint, typecheck TypeScript, dan build produksi Turbopack lulus.
- Pemeriksaan HTTP build produksi: nota cabang lain, ID tidak valid, dan nota tidak ada menampilkan pesan Indonesia yang sama dan tautan kembali, tanpa nomor nota cabang lain.
- Tidak ada perubahan schema, migration, dependensi, atau konfigurasi. Database tim dan server rilis tidak dipakai pada pengujian ini.
