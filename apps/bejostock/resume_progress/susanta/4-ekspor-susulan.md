# Kasir ekspor CSV dan nota susulan

Tanggal: 14 Desember 2026. Branch: `fitur/kasir-transaksi`. Basis: `3187f46`.

## Ekspor penjualan

- Form unduh ada pada `/kasir/transaksi`. Endpoint: GET `/api/v1/kasir/ekspor?dari=YYYY-MM-DD&sampai=YYYY-MM-DD&status=selesai`.
- Rentang dihitung sebagai hari kalender WIB, dari pukul 00.00.00 sampai 23.59.59.999. Tanggal harus valid dan terurut.
- Admin mengekspor cabang sendiri; permintaan cabang lain ditolak 403. Owner dapat memilih cabang atau semua cabang.
- Status awal **selesai**. Pilihan `void` atau `semua` tersedia untuk audit. Analisis penjualan/forecasting harus mengecualikan void dan memisahkan jasa dari kebutuhan stok barang.
- Satu baris CSV adalah satu detail transaksi. Satu produk yang mengambil dua batch menghasilkan dua baris. Jumlah terjual dihitung dengan SUM(jumlah), bukan jumlah baris; nilai penjualan dihitung dengan SUM(subtotal), setelah penyaringan status.
- Ekspor mencakup seluruh hasil filter, bukan hanya halaman riwayat yang terlihat. Lebih dari 10.000 detail ditolak dengan permintaan mempersempit filter; data tidak dipotong diam-diam.
- UTF-8 dengan BOM, pemisah koma, CRLF, kutip digandakan, dan pengamanan awalan formula spreadsheet termasuk setelah spasi/kontrol. Teks berpotensi formula diberi awalan apostrof; pemakai data perlu mempertimbangkan awalan tersebut untuk pemetaan kode/nama. Respons memakai no-store dan nosniff.
- Nama/kategori/merek/ukuran produk berasal dari master saat ekspor. Harga, jumlah, diskon, subtotal, batch, status dan waktu berasal dari transaksi tersimpan.

Urutan kolom mengikuti contoh untuk DS dengan tambahan `tipe_produk`:

| Kolom | Arti |
| --- | --- |
| detail_id | ID unik detail, bukan ID nota |
| nomor_transaksi | Nomor nota sistem; dapat berulang antardetail |
| status | selesai atau void |
| waktu_transaksi_wib | ISO 8601 dengan +07:00, ketelitian detik; nota susulan memakai waktu penjualan asli |
| cabang_kode | Kode master cabang |
| produk_kode | Kode master produk |
| nama_produk | Nama master saat ekspor |
| kategori | Nama kategori master saat ekspor |
| tipe_produk | barang atau jasa |
| merek | Boleh kosong |
| ukuran | Teks; boleh kosong |
| batch_id | Kosong untuk jasa; jangan menghapus rincian batch ganda |
| jumlah | Kuantitas pada detail; barang dalam satuan dasar pcs |
| harga_satuan | Harga sebelum diskon yang disimpan saat transaksi, integer rupiah |
| diskon_rupiah | Total potongan baris, bukan potongan per unit |
| subtotal | jumlah × harga_satuan − diskon_rupiah, integer rupiah |

## Nota manual atau susulan

User menegaskan bahwa nota ini untuk penjualan yang **belum tercatat**, sehingga stok dikurangi ketika nota dimasukkan. Fitur ini tidak dipakai sebagai arsip penjualan yang stoknya telah dikoreksi lewat opname atau pencatatan lain.

- Aktifkan “Catat nota manual / susulan” di kasir. Isi nomor manual 1–40 karakter, waktu penjualan asli dalam WIB, dan alasan 3–100 karakter. Nomor dinormalisasi dengan trim dan huruf besar, tanpa membatasi simbol pada nomor asli.
- Waktu wajib valid, menyertakan zona waktu pada API, maksimal 30 hari ke belakang dari waktu pencatatan, dan tidak di masa depan (diperketat pada 17 Desember 2026 setelah audit PR #13). API menerima `susulan: { nomorManual, waktuTransaksi, alasan }` pada POST transaksi. Rincian perbaikan ada di `8-perbaikan-uuid-tanggal.md`.
- `waktu_transaksi` mengikuti penjualan asli; `dicatat_pada` menyimpan saat input. Nomor TRX sistem tetap berdasarkan hari pencatatan. Riwayat dan detail menampilkan nomor manual; pencarian menerima nomor sistem maupun manual sampai 40 karakter.
- Basis stok adalah **sisa stok saat ini**. Hanya batch yang sudah masuk pada waktu penjualan asli yang boleh dipakai. Preview dan server memakai batas tanggal yang sama, dengan urutan dan penguncian FIFO milik mesin stok bersama. Jika sisa batch yang memenuhi tanggal tidak cukup, pencatatan ditolak untuk direkonsiliasi dengan owner.
- Mengubah waktu atau mode mengosongkan keranjang karena batch dan harganya dapat berubah. Jasa tetap tanpa mutasi stok.
- Harga memakai nilai batch/jasa saat input; tidak merekonstruksi harga historis yang telah berubah. Kasir harus mencocokkan total dengan nota asli sebelum menyimpan. Tidak ada penggantian harga manual diam-diam.
- UUID melindungi pengiriman ulang satu permintaan. Indeks unik `(cabang_id, nomor_manual)` juga mencegah nota manual yang sama dimasukkan dengan UUID baru. Duplikat mendapat 409; stok dan jumlah nota tidak bertambah. Nomor yang sama boleh dipakai cabang berbeda.
- Referensi manual tetap unik setelah void untuk menjaga jejak nota asli. Penggantian atau koreksi referensi yang sudah dicatat belum tersedia.
- Satu tinjauan owner jenis `susulan` dicatat dalam transaksi database yang sama; notifikasi dikirim setelah commit. Diskon dan void tetap mengikuti alur sebelumnya.

## Migrasi dan koordinasi

- Sebelum menjalankan kode baru: `npm run db:generate`, lalu `npm run db:deploy` pada database lingkungan yang hendak dipakai.
- Migrasi `20261214150000_nota_susulan` menambah tiga kolom nullable dan indeks unik. Nota lama tetap memiliki metadata susulan kosong. Tidak ada tabel baru, penghapusan data lama, atau dependensi tambahan.
- Andrew: `kurangiStokFifo` mendapat opsi `pada` untuk membatasi tanggal batch pada nota susulan. Pemanggil biasa tidak berubah. Invarian tetap diperiksa terhadap seluruh stok sebelum batch yang memenuhi tanggal dipilih.
- Aira: memakai kontrak `catatUntukDitinjau` jenis `susulan` yang sudah ada; tidak mengganti kontrak antrean owner.
- DS/AE: format ekspor memiliki 16 kolom. Gunakan waktu penjualan asli untuk pengelompokan hari/minggu; nota susulan dapat memperbarui periode sebelumnya. Sinkronisasi atau pelatihan ulang data model belum diotomatisasi di tahap ini.

## Verifikasi

- **253 tes lulus tanpa skip**, termasuk MySQL untuk kasir, stok, barang masuk, opname, harga dan peringatan. Lint, typecheck, dan build produksi Turbopack lulus.
- Tes baru mencakup format/keamanan CSV, batas tanggal WIB, akses cabang, batas 10.000 detail, status void, timestamp susulan, sidik permintaan, dua UUID untuk satu nomor manual, batch setelah waktu penjualan, pencarian nomor manual, replay serta void susulan.
- Satu pengujian penuh sempat mengalami deadlock karena fixture ekspor memakai cabang seed yang juga dipakai tes lain. Fixture ekspor dipindahkan ke cabang dan akun khusus yang di-rollback; pengujian penuh setelah perbaikan lulus.
- Chrome mengunduh CSV Selesai (1 baris) dan Semua status (4 baris) dari data browser sintetis sebelum nota susulan ditambahkan. Berkas benar-benar dibaca ulang: 16 kolom, total selesai Rp37.655 pada keduanya; CSV semua status juga memuat rincian void.
- Chrome menyimpan nota manual `MAN-UJI-1412`: 1 barang + 1 jasa senilai Rp150.000, waktu asli 13 Desember 2026 pukul 10.00 WIB, serta waktu input 14 Desember. Detail dan antrean owner menampilkan referensi dan alasannya.
- Uji HTTP pada build final: duplikat referensi mendapat 409 tanpa tambahan nota atau perubahan stok; pencarian manual mendapat 200; CSV periode asli mendapat 200/no-store dan timestamp WIB yang benar; ekspor admin ke cabang lain mendapat 403.
- Review kode independen: tidak menemukan masalah stok, migrasi atau keamanan yang tersisa. Pembatasan simbol nomor manual dihapus dan pencarian manual ditambahkan, masing-masing diverifikasi dengan tes yang gagal sebelum diperbaiki lalu lulus. Umpan balik ekspor juga dibersihkan ketika pilihan cabang/status berubah.
- Form memakai komponen tim, label terhubung, validasi tanggal native, penanganan galat, dan pola Modern Web Guidance.
- Seluruh pengujian memakai database sementara, bukan `.env` dan database asli pengguna/tim. Migrasi belum diterapkan ke server tim; branch belum merge atau deploy.

Laporan/rekap, log aktivitas sebagai halaman, serta transfer stok opsional tetap berada di luar tahap kasir ini.
