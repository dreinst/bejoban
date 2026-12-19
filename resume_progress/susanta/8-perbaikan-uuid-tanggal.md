# Perbaikan UUID dan batas waktu nota susulan

Tanggal: 17 Desember 2026. Perbaikan lanjutan audit Andrew pada PR #13.
Dasar kode: `main` pada `41a9f0a`, termasuk integrasi AI dan kasir Susanta yang sudah digabung.

## UUID pada HTTP/IP lokal

- Penyebab: form langsung memanggil `crypto.randomUUID()`, yang tidak tersedia pada konteks HTTP biasa selain localhost.
- `buatKunciTransaksi()` tetap memakai `randomUUID()` bila tersedia. Jika tidak tersedia, UUID v4 dibuat dari 16 byte acak `crypto.getRandomValues()`, dengan bit versi dan varian UUID yang benar.
- Form menyimpan satu kunci untuk isian yang sama. Percobaan kirim ulang memakai kunci yang sama; perubahan isian atau transaksi berhasil tetap meresetnya seperti sebelumnya.
- Tes menjalankan generator tanpa kemampuan `randomUUID`, tetapi memakai sumber acak Web Crypto asli. Seratus kunci yang dibuat memiliki bentuk UUID v4, unik dalam pengujian, dan diterima skema API.

## Tanggal nota susulan

- Dipilih batas maksimal **30 x 24 jam** ke belakang dari waktu pencatatan, salah satu opsi dalam catatan Andrew. Waktu tepat 30 hari masih diterima, sedangkan waktu lebih lama dan masa depan ditolak.
- Pemeriksaan berlaku pada POST transaksi, validasi awal di fungsi penyimpanan transaksi, dan parameter `pada` pada pencarian produk/batch. Mengirim permintaan langsung ke API tetap terkena batas.
- Form menampilkan bantuan, pesan galat, serta atribut min/max dalam WIB. Batas awal input dibulatkan ke menit berikutnya karena form memakai ketelitian menit. Jam form diperbarui saat mode susulan dibuka dan setiap 30 detik. Server memeriksa batas kembali saat menyimpan transaksi.
- Waktu pada API dibandingkan sebagai saat absolut: nilai UTC dan WIB yang menunjuk waktu sama mendapatkan hasil validasi sama.
- Nota lama yang sudah tersimpan tetap dapat dibaca dan diekspor. Batas ini mengatur pencatatan susulan baru.
- Tidak ada perubahan schema, migration, dependensi, atau konfigurasi database.

## Pengujian

- Dua tes regresi mula-mula gagal dengan penyebab yang sesuai: `randomUUID is not a function` dan nota tahun 2001 masih diterima.
- Tes unit mencakup fallback UUID, validasi usia nota pada pencarian dan penyimpanan, batas tepat 30 hari, batas masa depan, serta batas input WIB saat tanggal UTC berganti.
- Tes MySQL membuktikan nota terlalu lama ditolak sebelum membuat nota, mutasi, atau tinjauan, dan stok serta sisa batch tetap sama. Fixture susulan menggunakan waktu relatif agar tes tidak kedaluwarsa.
- Seluruh suite: **296 tes lulus, 0 gagal, 0 dilewati**, memakai MySQL lokal sementara port 3308.
- ESLint, pemeriksaan tipe TypeScript, dan build produksi Turbopack lulus. Build dijalankan di luar sandbox karena pembatasan junction dependensi Prisma pada Windows.
