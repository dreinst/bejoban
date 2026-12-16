# 3. Integrasi layanan AI untuk forecasting (Andrew)

16 Desember 2026, branch `fitur/integrasi-ai`

## Bagian FS

- Owner dapat menekan **Perbarui prediksi** di `/forecasting`, termasuk saat tabel model masih kosong.
  Aksi server memeriksa `wajibAksi(bolehKelolaForecasting)`. Tombol menampilkan status memuat
  dan toast memberi tahu hasilnya.
- Tombol dan jadwal memakai kunci MySQL `GET_LOCK` pada koneksi tersendiri sampai transaksi selesai.
  Permintaan kedua ditolak tanpa memanggil layanan.
- Back-end mengecek kesehatan, membaca model dan meminta prediksi. Tiap permintaan memakai
  `X-Api-Key` dan batas 120 detik. Joi memeriksa bentuk data, versi, tanggal, rentang dan
  kelengkapan hasil. Peringatan tercatat di log server.
- Untuk tiap baris stok produk aktif berkategori `pakaiStok`, back-end menjumlahkan
  `detail_transaksi.jumlah` dalam pcs dari nota `transaksi.status = selesai`. Baris yang terpecah
  karena FIFO dijumlahkan. Cabang dan waktu transaksi berasal dari nota. Minggu kosong diisi nol.
- Hasil satu transaksi meliputi metadata model baru, 52 minggu aktual, 12 minggu prediksi
  dan rekomendasi berstatus `baru`. Pembaruan versi yang sama mengganti prediksi mingguan,
  mempertahankan metadata model dan menambah rekomendasi. Status lama tetap tersimpan.
  Halaman dan CSV hanya membaca rekomendasi dengan `dibuat` terbaru untuk model terpilih.

## Jejak pembaruan

Log aktivitas mencatat pemicu, hasil, versi dan jumlah kode unik yang dilewati. Peringatan riwayat
pendek tidak menambah hitungan kode. Pemicu manual memakai ID owner dari sesi. Karena
`log_aktivitas.pengguna_id` wajib terisi, pemicu jadwal memakai identitas `sistem.jadwal.forecasting`
yang dibuat saat jadwal pertama kali mencatat aktivitas. Identitas ini nonaktif, tanpa cabang
dan tanpa sandi yang bisa dipakai masuk. Jangan gunakan nama tersebut untuk akun manusia.

## Mencoba di lokal

Gunakan database uji lokal yang sudah diisi seed. Isi `AI_URL=http://127.0.0.1:8021`,
`AI_API_KEY` dan `JADWAL_KUNCI` di `.env`. Kedua kunci harus berbeda. Jalankan
`npx tsx scripts/layanan-ai-tiruan.ts` dan `npm run dev -- --port 3621` di terminal terpisah.
Jika port 8021 terpakai, atur `AI_TIRUAN_PORT=18021` dan `AI_URL=http://127.0.0.1:18021` di `.env`.
Masuk sebagai owner di `http://localhost:3621/forecasting`. Untuk jawaban rusak, mulai ulang tiruan
dengan `AI_TIRUAN_GALAT=rusak`. Tiruan hanya untuk uji FS. Rincian mode lain ada di [README](../../README.md#memperbarui-prediksi-lewat-layanan-ai).

Contoh crontab Senin pukul 02.00 WIB bila mesin memakai Asia/Jakarta. Simpan header
`X-Jadwal-Kunci: nilai-rahasia` di `/etc/bejostock/jadwal.header` milik pengguna cron dengan izin
`600`. Ganti `nilai-rahasia` dengan nilai `JADWAL_KUNCI` aplikasi. Belum ada cron yang dipasang.

```cron
0 2 * * 1 curl -fsS -X POST -H @/etc/bejostock/jadwal.header http://localhost:3621/api/forecasting/perbarui
```

## Hal yang perlu diselaraskan

AE masih menyiapkan layanan asli, image dan contoh panggilan. DS masih menyiapkan dataset bersih,
fitur dan evaluasi terhadap baseline. Empat pertanyaan di [kontrak](../../KONTRAK-API-AI.md) tetap terbuka.

Usulan klarifikasi untuk integrasi berikutnya

- Tentukan cara membedakan produk baru dari produk tanpa penjualan setelah seluruh riwayat
  dilengkapi menjadi 52 minggu. Tiruan memberi peringatan bila benar-benar menerima kurang dari delapan minggu.
- Bedakan kode yang dilewati lewat data terstruktur. Saat ini back-end mencari kode dalam teks
  peringatan agar pasangan yang hilang tanpa penjelasan tetap ditolak.
- Sepakati nilai kosong untuk
  merek dan ukuran, serta cara menghitung lead time. Saat ini setiap dokumen penerimaan dihitung
  sekali per pasangan. Selisih tanggal WIB dirata-ratakan dan dibulatkan ke hari penuh.
