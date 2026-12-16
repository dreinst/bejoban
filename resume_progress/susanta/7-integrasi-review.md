# Integrasi kasir dan persiapan review

Tanggal: 15 Desember 2026. Branch: `fitur/kasir-transaksi`. Pemeriksaan remote memakai `origin/main` pada `a5aa50f`.

## Pembaruan 16 Desember 2026

- `main` pada `1245ebc`, termasuk PR #8 dan #9, sudah digabung ke branch ini. Konflik satu file `features/stok/jalankan.ts` diselesaikan dengan signature timeout dari opname dan `db.$transaction(fn, { ...opsiTransaksiStok, ...opsi })`.
- Opname tetap dapat memakai timeout 60 detik; seluruh mutasi stok tetap memakai `ReadCommitted`. Pemanggil kasir yang tidak mengirim opsi tetap kompatibel.
- Hasil gabungan: **265 tes lulus tanpa skip**, termasuk finalisasi 1.500 produk dalam batas transaksi bawaan 5 detik, regresi peringatan serentak, serta integrasi penjualan sampai void. Lint, typecheck dan build produksi Turbopack lulus.
- Pengujian memakai MySQL sementara port 3308. Penggabungan ini memperbarui branch fitur, belum menggabungkan PR #10 ke `main` atau melakukan deploy.

## Hasil integrasi

- Seluruh `main` yang diperiksa sudah menjadi bagian branch ini. Tidak diperlukan merge ulang `main`, dan tidak ada branch teman yang digabung pada tahap ini.
- Alur integrasi MySQL: penjualan 2 barang dari batch berbeda dan 1 jasa, subtotal Rp270.000, diskon nominal Rp27.000, total Rp243.000. Hasil tersimpan di laporan sebagai 1 nota, bukan 3 nota detail.
- Penjualan mengurangi stok 3 menjadi 1, membuka peringatan minimum dan tinjauan diskon. Void mengembalikan stok ke dua batch asal, menutup peringatan, menambah tinjauan void, dan mengeluarkan nota dari penjualan bersih. Buku stok tetap memuat pengurangan/pengembalian, sedangkan kedua kejadian tetap terbaca di log.
- Tes integrasi memakai fixture cabang/akun/produk khusus dan di-rollback. Tidak mengubah database atau server tim.

## Perbaikan transaksi serentak

- Dua kasir dapat membaca master sebelum menunggu nomor/stock lock. Pada isolasi bawaan MySQL `RepeatableRead`, pembacaan peringatan sesudah menunggu dapat masih memakai snapshot lama. Kasus yang direproduksi: stok awal 3, batas 2, dua penjualan 1 pcs menghasilkan 2 nota dan stok 1 yang benar, tetapi 2 peringatan aktif.
- `opsiTransaksiStok` di `features/stok/mutasi.ts` menetapkan `ReadCommitted`. Opsi ini dipakai `jalankanMutasi` dan `simpanBatasMinimum`, karena perubahan batas tidak melewati wrapper mutasi stok.
- Kunci `stok_cabang` dan batch tetap dipakai sampai commit; hanya profil pembacaan transaksi mutasi yang berubah. Pencarian peringatan tetap nonlocking, sehingga tidak menambahkan kunci rentang kosong pada indeks peringatan. Laporan dan log tetap memakai `RepeatableRead` untuk snapshot pembacaan.
- Pemanggil baru yang menjalankan fungsi inti mutasi/evaluasi secara langsung harus memakai `opsiTransaksiStok` dan memenuhi kontrak kunci stok. Acuan: [dokumentasi isolasi MySQL 8.0](https://dev.mysql.com/doc/refman/8.0/en/innodb-transaction-isolation-levels.html).
- Tes regresi terbukti gagal dengan isolasi lama (2 peringatan, seharusnya 1), lalu lulus dengan profil baru. Tes juga mencakup perubahan batas bersamaan pada satu stok dan pembukaan peringatan pada dua stok berbeda.
- Perbaikan mencegah duplikasi baru; tidak menghapus otomatis peringatan ganda yang mungkin sudah tersimpan sebelumnya. Tidak ada migration baru untuk perbaikan ini.

## Koordinasi review dan rilis

- Andrew: review pemakaian mesin FIFO, pengembalian batch asal, profil transaksi mutasi, serta migration metadata nota susulan `20261214150000_nota_susulan`.
- Aira: review integrasi tinjauan diskon/void/susulan, peringatan dan perubahan batas, serta tautan nota pada antrean tinjauan.
- PR #9 `fitur/opname-finalisasi-cepat` juga mengubah `features/stok/jalankan.ts` untuk opsi timeout. Saat kedua perubahan digabung, pertahankan signature timeout dan gunakan `db.$transaction(fn, { ...opsiTransaksiStok, ...opsi })`. Perubahan opname tersebut belum menjadi bagian branch ini.
- PR #8 kontrak API AI belum digabung; perubahan branch ini tidak mengganti kontrak tersebut. Ekspor CSV tetap memakai format 16 kolom yang dijelaskan pada catatan tahap 4.
- Sebelum aplikasi baru dijalankan pada staging: generate Prisma dan terapkan migration dengan `npm run db:generate` lalu `npm run db:deploy`. Jangan memakai reset database. Setelah itu jalankan build dan uji penerimaan tim.
- Checklist penerimaan: admin hanya cabangnya; owner dapat memilih cabang; total multi-batch sesuai nota; diskon dan nota susulan masuk tinjauan; void mengembalikan stok tepat sekali; CSV dan laporan mengecualikan void secara default; log tidak mengirim hash internal.

## Verifikasi akhir

- **264 tes lulus, tanpa skip**, termasuk MySQL; lint, typecheck dan build produksi Turbopack lulus.
- Review independen seluruh branch menemukan isu peringatan serentak di atas; strategi akhir beserta regresinya sudah diperiksa ulang dan tidak menyisakan temuan penting/kritis.
- Pemeriksaan build/UI/HTTP tiap fitur tercatat di tahap 2 sampai 6. Tahap ini menambahkan pengujian lintas modul dan konkurensi database.
- Tidak ada workflow GitHub Actions dalam checkout yang diperiksa; bukti pengujian di atas berasal dari lingkungan lokal, bukan CI atau server tim.
- Branch dipertahankan untuk review. Belum merge `main` atau deploy. Pemulihan UUID checkout setelah refresh, impor riwayat penjualan, serta transfer stok opsional tetap belum tersedia. Impor produk/stok awal yang sudah ada tidak sama dengan impor riwayat penjualan.
