# Kontrak API layanan AI (usulan v1)

Status: usulan dari FS (Andrew) untuk disepakati bersama AE (Bintang) dan DS (Hanidura, Wildan). AE sudah menyetujui dan memakai kontrak ini di layanan `ai/` (20 Des 2026), dan poin terbuka 1–3 di bawah sudah dijawab. Kalau ada yang mau diubah, ubah langsung berkas ini lewat PR supaya semua pihak membaca versi yang sama.

Dokumen ini menjawab poin 5 di bagian "Perlu diputuskan tim" pada README: model mengisi tabel forecasting **lewat API**, bukan skrip Python yang menulis langsung ke MySQL.

## Alur

1. Layanan AI dibuat AE dengan FastAPI atau Flask. Layanan ini menerima riwayat penjualan dan stok dari back-end, lalu mengembalikan prediksi mingguan dan rekomendasi restock.
2. Back-end Next.js memanggil layanan AI seminggu sekali (Senin pukul 02.00 WIB) dan saat owner menekan tombol "Perbarui prediksi" di `/forecasting`.
3. Back-end menulis hasilnya ke `model_forecast`, `prediksi_mingguan`, dan `rekomendasi_restock` dalam satu transaksi. Kalau layanan AI gagal atau jawabannya tidak sesuai kontrak, tabel lama tidak disentuh dan halaman tetap menampilkan hasil model terakhir.
4. Layanan AI tidak membuka MySQL. Semua data masuk dan keluar lewat API.
5. Halaman `/forecasting` dan dashboard owner tetap membaca ketiga tabel itu. Keduanya tidak memanggil layanan AI langsung, jadi halaman tidak ikut lambat atau mati kalau layanan AI sedang bermasalah.

Versi 1 tidak mengubah skema database.

## Aturan umum

| Hal | Aturan |
|---|---|
| Alamat | Dibaca dari env `AI_URL`. Di server: `http://asah-ai:8000` (jaringan internal Docker, tidak dibuka ke internet). Di lokal: `http://localhost:8000`. |
| Kunci | Header `X-Api-Key` berisi env `AI_API_KEY`. Tanpa kunci atau kunci salah: `401`. |
| Format | JSON UTF-8, nama field memakai `snake_case`. |
| Produk dan cabang | Dikenali dari kode, bukan id database: `produk_kode` (misalnya `BAN-001`) dan `cabang_kode` (`BTU` untuk Toko Utama, `KRG` untuk Karanglo). Kode tetap sama walau database dibuat ulang, jadi bisa dicocokkan dengan dataset DS. |
| Minggu | Tanggal Senin berbentuk `YYYY-MM-DD` menurut WIB. Satu minggu dihitung Senin sampai Minggu. |
| Jumlah | Dalam pcs dan bilangan bulat. Prediksi dan batasnya boleh desimal, dua angka di belakang koma. |
| Waktu tunggu | Back-end menunggu paling lama 120 detik per permintaan. |
| Galat | Badan jawaban `{"galat": {"kode": "...", "pesan": "..."}}`. Status `400` untuk format salah, `401` untuk kunci, `422` untuk data yang tidak bisa diproses, `500` untuk galat layanan. |

## `GET /v1/kesehatan`

Dipakai healthcheck container dan pengecekan dari back-end sebelum memanggil prediksi.

```json
{ "status": "ok", "versi_model": "lgbm-2026-12-15" }
```

## `GET /v1/model`

Informasi model yang sedang dipakai layanan.

```json
{
  "versi_model": "lgbm-2026-12-15",
  "dilatih_pada": "2026-12-15T03:00:00Z",
  "horizon_minggu": 12,
  "interval": 0.8,
  "metrik": { "wape": 18.4, "mape": 24.1, "wape_baseline": 20.9 },
  "catatan": "Dilatih dari data penjualan Kasir Pintar Jan sampai Nov 2026."
}
```

- `wape`, `mape`, dan `wape_baseline` dalam persen. Baseline-nya rata-rata bergerak 4 minggu.
- Back-end menyimpan jawaban ini ke `model_forecast` (`versi`, `dilatih_pada`, `wape`, `mape`, `wape_baseline`, `horizon_minggu`, `catatan`, dengan `contoh = false`). Versi yang sudah tersimpan tidak ditulis ulang.

## `POST /v1/prediksi`

### Permintaan

```json
{
  "minggu_mulai": "2026-12-14",
  "horizon_minggu": 12,
  "produk": [
    { "kode": "BAN-001", "kategori": "Ban", "merek": "Dunlop", "ukuran": "185/65 R15" }
  ],
  "riwayat": [
    { "produk_kode": "BAN-001", "cabang_kode": "BTU", "minggu": "2025-12-15", "terjual": 4 },
    { "produk_kode": "BAN-001", "cabang_kode": "BTU", "minggu": "2025-12-22", "terjual": 0 }
  ],
  "stok": [
    { "produk_kode": "BAN-001", "cabang_kode": "BTU", "jumlah": 8, "batas_minimum": 2, "lead_time_hari": 5 }
  ]
}
```

- `minggu_mulai`: Senin minggu pertama yang diprediksi, biasanya minggu berjalan.
- `riwayat`: total terjual per minggu, diambil dari transaksi berstatus `selesai`. Transaksi void tidak dihitung. Back-end mengirim 52 minggu terakhir dan menulis minggu tanpa penjualan sebagai `0`, jadi deretnya tidak bolong.
- Produk jasa (kategori tanpa stok) dan produk nonaktif tidak dikirim.
- `stok`: posisi stok saat permintaan dibuat. `lead_time_hari` boleh `null`. Kalau kosong, layanan memakai bawaan 5 hari untuk ban dan velg dan 3 hari untuk produk lain, sama dengan data contoh di seed.

### Jawaban 200

```json
{
  "versi_model": "lgbm-2026-12-15",
  "prediksi": [
    { "produk_kode": "BAN-001", "cabang_kode": "BTU", "minggu": "2026-12-14", "prediksi": 3.4, "batas_bawah": 1.2, "batas_atas": 5.8 }
  ],
  "rekomendasi": [
    {
      "produk_kode": "BAN-001",
      "cabang_kode": "BTU",
      "prediksi_kebutuhan": 7,
      "saran_jumlah": 4,
      "saran_tanggal": "2026-12-18",
      "rata_mingguan": 3.25,
      "lead_time_hari": 5,
      "safety_stock": 3,
      "penjelasan": "Laku sekitar 3 per minggu, stok 8 cukup sampai pekan depan. Pesan 4 paling lambat 18 Des supaya tidak di bawah stok aman."
    }
  ],
  "peringatan": []
}
```

Aturan isi jawaban:

- `prediksi` berisi tepat `horizon_minggu` baris untuk setiap pasangan produk dan cabang di `stok`. `batas_bawah` dan `batas_atas` adalah rentang 80 persen, yang tampil sebagai pita di grafik.
- `rekomendasi` berisi satu baris untuk setiap pasangan produk dan cabang. `saran_jumlah` boleh `0`, artinya belum perlu pesan. Halaman menampilkannya sebagai prioritas rendah.
- `prediksi_kebutuhan` adalah perkiraan terjual selama lead time.
- `saran_tanggal` adalah hari terakhir memesan supaya stok sekarang cukup sampai kiriman datang (peluang 80 persen), dihitung dari prediksi, stok sekarang, dan lead time. Kalau stok sudah tidak cukup, nilainya hari ini menurut WIB (atau `minggu_mulai` bila hari ini tidak berada di minggu itu). `saran_jumlah` memakai peluang 95 persen; tanggal sengaja memakai peluang lebih rendah supaya tidak semua barang tampak mendesak.
- `penjelasan` boleh kosong, paling panjang 300 karakter, dalam bahasa Indonesia.
- `penjelasan_sumber` opsional: `"gemini"` kalau kalimatnya ditulis Gemini, `"templat"` kalau dari templat angka. Layanan lama yang tidak mengirimnya tetap diterima; aplikasi lalu tidak menampilkan label "Dibuat otomatis oleh AI".
- Produk dengan riwayat kurang dari 8 minggu tetap diberi prediksi. Layanan boleh memakai cara sederhana (misalnya rata-rata) untuk produk ini, lalu menyebutnya di `peringatan`.
- Kode produk atau cabang yang tidak dikenal layanan dilewati dan disebut di `peringatan` (daftar teks).

### Cara back-end menyimpan

| Dari jawaban | Ke tabel | Catatan |
|---|---|---|
| `GET /v1/model` | `model_forecast` | satu baris per versi |
| `prediksi[]` | `prediksi_mingguan` | `model_id` dari versi di atas. Untuk minggu yang sudah lewat, `aktual` diisi back-end dari `riwayat` |
| `rekomendasi[]` | `rekomendasi_restock` | `status = baru`, `penjelasan` masuk ke `penjelasan_ai`, `dibuat` = waktu simpan |

Rekomendasi dari versi model sebelumnya tidak dihapus. Halaman selalu memakai versi terbaru, jadi status yang sudah diubah owner tetap tercatat di riwayat.

## Pembagian kerja

| Pihak | Pekerjaan |
|---|---|
| AE (Bintang) | Layanan FastAPI atau Flask sesuai kontrak ini, `Dockerfile` yang mendengar di port 8000, cara menjalankan di lokal, dan contoh permintaan untuk uji. |
| DS (Hanidura, Wildan) | Dataset bersih, pemilihan fitur, dan evaluasi WAPE dibanding baseline rata-rata bergerak 4 minggu. Angkanya dilaporkan lewat `GET /v1/model`. |
| FS (Andrew) | Pengirim data dan penyimpan hasil di back-end, jadwal mingguan, tombol "Perbarui prediksi", dan menjalankan layanan AI di server sebagai container `asah-ai` di samping app di stok.bejoban.com. |

## Masih perlu disepakati

1. Horizon 12 minggu dan rentang 80 persen. Keduanya usulan lama dari README dan sudah dipakai halaman. Layanan AE di `ai/` memakai keduanya.
2. Tempat melatih model: dilatih ulang di layanan setiap `POST /v1/prediksi`, atau dilatih terpisah lalu berkas modelnya ikut masuk image. Usulan FS: dilatih terpisah, karena server hanya punya 1 vCPU. Usulan AE: pemilihan model dan setelannya dilakukan terpisah lewat backtest, lalu `versi_model` tetap selama satu rilis (`ai/asah_ai/model_terpasang.json`). Laju jual tiap produk dihitung ulang dari `riwayat` di setiap `POST /v1/prediksi`. Hitungannya ringan: 0,5–1,1 detik untuk 666 pasangan × 52 minggu dengan batas 1 vCPU.
3. Isi `penjelasan`: dibuat dari templat angka, atau lewat model generatif. Checklist Gen AI meminta satu fitur generatif, sedangkan keputusan tim 23 Oktober memilih tanpa API AI eksternal. Disepakati 20 Desember: `penjelasan` ditulis Gemini API (prompt terstruktur dengan contoh few-shot) dari angka yang sudah dihitung model, jadi model prediksi tetap dilatih sendiri. Kalau `GEMINI_API_KEY` kosong, Gemini lambat, kuota habis, atau kalimatnya tidak lolos pemeriksaan, layanan memakai templat dan menyebut alasannya di `peringatan`. Bentuk jawaban tidak berubah. Dengan Gemini, `POST /v1/prediksi` paling lama sekitar 50 detik, di bawah batas 120 detik. Arahan 23 Oktober tetap berlaku untuk model prediksi.
4. Data yang dibutuhkan dashboard owner (Susanta dan Hanidura) selain ketiga tabel ini. Usulan FS: dashboard membaca tabel yang sama, dan kalau butuh angka baru, field-nya ditambahkan ke kontrak ini.
