# Log aktivitas owner

Tanggal: 15 Desember 2026. Branch: `fitur/kasir-transaksi`. Basis: `3496c83`.

## Penggunaan

- Menu **Log aktivitas** ada di sidebar owner, alamat `/log`. Admin tidak memperoleh menu, halaman maupun isi API log.
- Filter tanggal WIB, pengguna dan aktivitas. Awal tampilan tanggal 1 bulan berjalan sampai hari ini. Tanggal harus valid dan terurut, maksimal 366 hari inklusif.
- Catatan terbaru berada di atas; waktu yang sama diurutkan menurut ID menurun. Ada 20 catatan per halaman. Tautan sebelumnya/berikutnya mempertahankan filter; halaman di luar batas memakai halaman terakhir.
- Kolom waktu menampilkan WIB hingga detik dan ID log. Nama dan peran akun adalah data pengguna saat ini, bukan salinan historis saat kejadian.
- Klik **Lihat rincian** untuk membaca nomor dokumen, alasan, nilai perubahan atau data lain yang memang tersimpan dalam log. Catatan tanpa detail tetap ditampilkan.
- Pilihan pengguna mencakup akun nonaktif supaya riwayatnya tetap dapat dicari. Jenis aktivitas diambil dari catatan tersimpan sehingga jenis baru tetap muncul tanpa mengubah daftar kode di UI.

## API dan integrasi

- `GET /api/v1/log?dari=YYYY-MM-DD&sampai=YYYY-MM-DD`. Opsional `penggunaId`, `aksi` dan `halaman`; aksi disaring persis menurut kode tersimpan, misalnya `transaksi_dibuat`.
- Respons `{ data, meta }`, dengan `meta: { halaman, per, total }`; `Cache-Control: no-store`. Setiap baris memuat ID, waktu ISO UTC, aksi, entitas, pengguna `{id, username, peran}` dan `rincian: [{label, nilai}]`.
- API dan fungsi query memeriksa owner sebelum membaca catatan/pilihan. Proyeksi pengguna secara eksplisit tidak mengambil password hash. `sidikInput` pada tingkat teratas detail kasir disembunyikan sebelum data dikirim ke UI/API karena hanya dipakai mekanisme internal kasir.
- Rincian JSON dirender sebagai teks React; bukan HTML. Nilai kosong, boolean, object dan array tetap dapat dibaca. Format rincian ini bukan kontrak pertukaran dataset DS/AE.
- Jumlah dan halaman log dibaca pada transaksi `RepeatableRead` yang sama. Membaca log tidak menulis atau mengubah catatan.
- Tidak mengubah pencatat log bersama, kontrak kasir/stok/DS, schema, migration atau dependensi. Tidak menduga cabang dokumen dari cabang akun karena owner dapat mengerjakan lebih dari satu cabang dan akun dapat berpindah cabang.

## Batas tahap ini

- Halaman ini hanya menampilkan kejadian yang telah dicatat penulis log yang ada. Tidak menambahkan pencatatan aksi yang belum tercakup. Helper log autentikasi yang sudah ada memakai best effort; kegagalan pencatatannya tidak menggagalkan aksi utama.
- Tidak menyediakan edit/hapus log atau transfer stok. Impor data historis dan keputusan pemilik dashboard tetap di luar tahap ini.
- Pola tabel mengikuti komponen tim dan **Modern Web Guidance**: header semantik, region gulir bernama yang dapat difokuskan, caption dan kolom waktu yang tetap terlihat saat digeser.

## Verifikasi

- **262 tes lulus tanpa skip**, termasuk MySQL; lint dan typecheck lulus. Build produksi Turbopack lulus.
- Tes baru memeriksa validasi, owner guard, format rincian dan penghilangan hash internal. Fixture MySQL terisolasi di-rollback: batas awal/akhir hari WIB, filter pengguna/aksi, urutan waktu sama, akun nonaktif, JSON null, aksi baru, hasil kosong dan 25 catatan dalam dua halaman tanpa duplikasi.
- Uji HTTP produksi memakai data browser sintetis: 3 log transaksi kasir, filter pengguna/aksi, hasil kosong, page clamp, rentang salah 422, owner 200/no-store, admin API 403, anonim 401. SSR memuat detail, keadaan kosong dan galat. Halaman admin menampilkan akses ditolak tanpa isi log.
- Sesuai catatan proxy/PPR repo, status HTTP halaman yang ditolak pada `next start` dapat 200, tetapi isi owner tidak terkirim; API memakai 403 sungguhan.
- Chrome: melihat 3 catatan transaksi, membuka rincian nota, lalu memilih pengguna melalui form sehingga hasil menjadi 1 catatan sesuai akun. Desktop dan viewport 380 px diperiksa; tabel dapat digeser horizontal, rincian dapat dibuka, dan identitas catatan tetap berada di bagian atas baris ketika detail panjang terbuka.
- Review kode independen tidak menemukan masalah penting atau kritis. Penghapusan hash mengikuti bentuk detail penulis kasir saat ini (tingkat teratas), bukan redaksi generik seluruh JSON.
- Pengujian memakai MySQL sementara di port 3308 dan aplikasi localhost, bukan database pengguna atau server tim. Belum merge `main` atau deploy.
