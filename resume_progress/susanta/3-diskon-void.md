# Kasir: diskon per nota dan void

Tanggal: 14 Desember 2026. Branch: `fitur/kasir-transaksi`. Melanjutkan tahap jasa dan nota (`97f6d74`).

## Perubahan

- Diskon berlaku pada seluruh nota, dengan pilihan persentase (0–100, maksimal dua desimal) atau nominal rupiah. Input positif wajib memiliki alasan, maksimal 100 karakter.
- Persentase dibulatkan ke rupiah terdekat, setengah ke atas. Total boleh nol pada diskon penuh.
- Potongan dibagi proporsional ke setiap detail barang/jasa. Sisa pembulatan dialokasikan ke pecahan terbesar, sehingga jumlah seluruh diskon detail sama persis dengan potongan nota.
- `detail_transaksi.diskon` berarti **total potongan satu baris**, bukan potongan per unit. Harga satuan tetap harga awal batch atau jasa; subtotal baris sudah dikurangi potongan.
- Kasir menampilkan subtotal, potongan dan total. Detail nota membaca nominal tersimpan dan menampilkan harga per batch.
- Pengiriman ulang dengan UUID yang sama mengembalikan nota yang sama. Sidik permintaan pada log menolak penggunaan ulang UUID untuk isian berbeda, termasuk diskon atau alasan. Urutan baris maupun properti JSON tidak memengaruhi sidik tersebut. Nota lama tanpa sidik tetap mendukung pengiriman ulang tanpa diskon.
- Void membatalkan **seluruh nota**, bukan sebagian item. Alasan wajib 3–120 karakter. Admin hanya dapat membatalkan nota cabang sendiri; owner dapat membatalkan nota semua cabang.
- Nota dikunci sebelum void dan produk diproses berurutan. Stok dikembalikan ke batch asal, termasuk batch yang sudah habis, dengan buku stok tipe `void`. Harga dan tanggal batch saat ini dipertahankan. Jasa tidak memutasi stok.
- Void ulang atau dua permintaan void serentak tidak mengembalikan stok dua kali. Alasan void awal tetap dipertahankan.
- POST `/api/v1/kasir/transaksi/[id]/void` tersedia. Antarmuka memakai konfirmasi dengan alasan dan fokus awal pada tindakan aman “Kembali”.
- Tidak menambah migrasi maupun dependensi.

## Integrasi

- Andrew: tambahan `kembalikanStokBatchAsal` di mesin stok bersama mengikuti urutan kunci stok-cabang lalu batch FIFO dan pemeriksaan invarian. Seluruh aksi tetap melalui `jalankanMutasi`; siaran stok berjalan setelah commit.
- Aira: diskon dan void memanggil `catatUntukDitinjau` di dalam transaksi database yang sama. Antrean owner menerima satu catatan per jenis per nota, termasuk nilai dan alasan. Event dikirim setelah commit.
- Ini mengikuti alur **tinjauan setelah transaksi** yang sudah tersedia pada modul harga. Diskon tidak menunggu persetujuan owner. Papan Draf 2 yang masih menunjukkan approval diskon per item perlu diselaraskan oleh tim.
- Tidak mengubah kontrak DS/AE. Ekspor penjualan belum dibuat; pemakai data nanti harus memperlakukan `status=void` sebagai pembatalan dan memakai arti diskon per baris di atas.

## Verifikasi

- Seluruh **242 tes lulus**, tanpa skip, termasuk pengujian MySQL untuk barang masuk, harga, stok opname, peringatan, mesin stok dan kasir.
- Tes baru mencakup dua cara input diskon, pembulatan, alokasi rupiah, rollback saat diskon/total salah, jasa gratis, replay UUID, pembatasan cabang, pengembalian batch habis dan dua void paralel.
- `npm run lint`, `npm run typecheck`, dan `npm run build` (Turbopack, termasuk pemeriksaan TypeScript) lulus.
- MySQL 8 dijalankan dengan data sementara dan database khusus uji. Database browser dipisahkan dari database pengujian otomatis. Konfigurasi `.env` asli dan data tim tidak dipakai untuk mutasi uji.
- Browser Chrome: 3 barang dari dua batch + 2 jasa menghasilkan subtotal Rp420.000; diskon 10% Rp42.000; total Rp378.000. Nota menyimpan potongan baris Rp20.000, Rp12.000, dan Rp10.000. Input 101% menonaktifkan checkout.
- Browser Chrome: jasa Rp50.000 dikurangi nominal Rp12.345 tersimpan sebagai nota Rp37.655.
- Browser Chrome: void mengubah status, menampilkan alasan, menghilangkan tombol pembatalan dan mengembalikan stok dari 0 menjadi 3. Kedua diskon dan satu void muncul di antrean owner dengan tautan nota.
- Dialog diuji setelah navigasi klien: Enter memilih “Kembali” tanpa membatalkan nota. Esc juga menutup dialog. Nota dan dialog diperiksa pada viewport 380 piksel; tabel detail dapat digeser mendatar.
- Modern Web Guidance digunakan untuk tabel semantik, dialog native, fokus aman dan perilaku keyboard.
- Review kode independen menemukan sidik permintaan semula dipengaruhi urutan properti JSON; sudah diperbaiki dan diberi tes regresi. Fokus dialog setelah navigasi klien juga diperbaiki dan diuji. Tidak ada temuan server kritis/utama yang tersisa pada review.
- Build Webpack sempat dipakai untuk diagnosis, tetapi tidak mengolah CSS Tailwind proyek ini. Verifikasi tampilan memakai build bawaan Turbopack. Build bawaan memerlukan akses junction Windows di luar sandbox.

## Batas tahap ini

- Belum merge atau deploy ke server tim; perlu review dan uji penerimaan tim.
- Ekspor CSV penjualan, nota manual susulan, laporan/rekap, dan fitur Susanta di luar kasir tetap tahap berikutnya.
- Pengembalian uang fisik/QRIS/debit ditangani operasional toko; tombol void mencatat pembatalan nota dan stok, bukan memanggil layanan pembayaran.
- Pemulihan UUID setelah refresh atau browser tertutup belum ditambahkan. Jangan menyimpulkan permintaan dengan UUID baru sebagai pengiriman ulang nota lama.
