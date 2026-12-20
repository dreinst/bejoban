# Layanan AI BejoStock

Layanan ini memprediksi penjualan mingguan setiap ban di setiap cabang Bejo Ban, lalu menyarankan berapa banyak
dan kapan harus memesan ulang. Setiap rekomendasi diberi penjelasan singkat berbahasa Indonesia yang ditulis
AI generatif (Gemini API), dengan templat teks sebagai cadangan. Back-end aplikasi BejoStock memanggilnya lewat
REST API (FastAPI) sesuai `KONTRAK-API-AI.md`.

## Daftar isi

1. [Masalah yang diselesaikan](#masalah-yang-diselesaikan)
2. [Data](#data)
3. [Preprocessing](#preprocessing)
4. [Model: Poisson musiman](#model-poisson-musiman)
5. [Perbandingan model](#perbandingan-model)
6. [Pengujian pada data yang disisihkan](#pengujian-pada-data-yang-disisihkan)
7. [Penyetelan dan pengaruhnya](#penyetelan-dan-pengaruhnya)
8. [Keseimbangan data](#keseimbangan-data)
9. [Rekomendasi restock](#rekomendasi-restock)
10. [Penjelasan dengan AI generatif](#penjelasan-dengan-ai-generatif)
11. [REST API](#rest-api)
12. [Menjalankan](#menjalankan)
13. [Batasan](#batasan)
14. [Library dan sumber](#library-dan-sumber)
15. [Struktur folder](#struktur-folder)

## Masalah yang diselesaikan

Bejo Ban adalah toko ban dengan dua cabang: Toko Utama Kota Batu (`BTU`) dan Karanglo (`KRG`). Toko ini menjual
333 jenis ban. Selama ini pemilik memutuskan kapan dan berapa banyak memesan berdasarkan perkiraan sendiri.
Akibatnya ada dua kerugian sekaligus:

- **Ban laris kehabisan.** Pembeli yang datang lalu pergi ke toko lain. Saat data diambil, 240 dari 666
  pasangan ban dan cabang stoknya nol.
- **Ban jarang laku menumpuk.** Modal tertahan di gudang. Hampir separuh pasangan ban dan cabang laku kurang
  dari satu kali per dua minggu.

Model ini menjawab dua pertanyaan pemilik untuk setiap ban di setiap cabang:

1. Berapa banyak yang akan laku setiap minggu selama 12 minggu ke depan, beserta rentang wajarnya?
2. Berapa yang perlu dipesan, dan paling lambat kapan, supaya stok tidak habis sebelum kiriman datang?

Pengguna akhirnya adalah pemilik dan staf toko. Mereka melihat hasilnya di aplikasi BejoStock, dan setiap
rekomendasi disertai penjelasan singkat dalam bahasa sehari-hari. Penjelasan ini ditulis oleh AI generatif dari
angka model, supaya pemilik yang tidak terbiasa dengan istilah stok tetap paham alasan sebuah saran.

## Data

**Sumber:** volume penjualan per produk berasal dari laporan penjualan asli Bejo Ban. Pembagian per minggu, per
cabang, dan pola musimnya disusun oleh tim Data Science capstone A26-CS233 dari laporan tersebut.
Data ini tidak disimpan di repo karena berisi data asli toko. Saat aplikasi berjalan, back-end mengirim data
yang sama bentuknya lewat `POST /v1/prediksi`.

| Berkas | Isi | Ukuran |
|---|---|---|
| `produk_master_ban.csv` | kode, kategori, merek, ukuran | 333 produk, semuanya kategori Ban. 10 produk tanpa merek. |
| `riwayat_mingguan_ban.csv` | minggu (Senin), produk, cabang, jumlah terjual | 34.632 baris: 666 pasangan × 52 minggu, tanpa minggu bolong |
| `stok_ban.csv` | stok sekarang, batas minimum dari pemilik, lead time | 666 baris. 35 lead time kosong. |
| `contoh_request_prediksi.json` | isi CSV di atas dalam format permintaan API | 4,3 MB |

Ciri data yang menentukan pilihan model:

| Ciri | Nilai |
|---|---|
| Periode | 15 Des 2025 sampai 7 Des 2026 (52 minggu) |
| Minggu tanpa penjualan | 47,6% dari semua baris |
| Pasangan yang laku ≥ 2 per minggu | 162 dari 666 |
| Pasangan yang laku < 0,5 per minggu | 290 dari 666 |
| Porsi penjualan per cabang | BTU 69,8%, KRG 30,2% |
| Musim ramai Nov–Mar | 1.412 pcs per minggu, dibanding 1.124 di luar musim (×1,26) |
| Ragam dibagi rata-rata per deret (median) | 0,98 |

Ragam yang hampir sama dengan rata-rata berarti penjualan mingguan tiap ban hampir seacak sebaran Poisson.
Penjualan minggu ini hampir tidak memberi petunjuk untuk minggu depan, kecuali lewat laju rata-ratanya dan musim.

## Preprocessing

Semua langkah ini berjalan di layanan setiap kali ada permintaan (`asah_ai/layanan.py`), jadi data dari
back-end diperlakukan sama dengan data saat pengujian.

1. **Validasi format.** Tipe data, tanggal, jumlah tidak negatif, horizon 1–26 minggu, teks paling panjang 200
   karakter, dan batas jumlah baris sebagai pengaman memori (20.000 produk, 40.000 stok, 2 juta baris riwayat).
   Kalau salah, jawabannya `400 format_salah` dan pesannya menyebut kolom mana yang salah.
   Dua hal sengaja **tidak** ditolak, supaya satu data salah tidak menggagalkan prediksi seluruh toko:
   - lead time lebih dari 180 hari dipangkas menjadi 180 hari, dengan peringatan;
   - riwayat yang lebih tua dari 156 minggu diabaikan, dengan peringatan.
2. **Validasi isi.** Kalau ada masalah berikut, jawabannya `422`:
   - pasangan stok ganda (`stok_ganda`)
   - minggu ganda di riwayat (`riwayat_ganda`)
   - tanggal bukan hari Senin (`bukan_senin`)
   - tidak ada riwayat yang bisa dipakai (`riwayat_kosong`)
   - tidak ada stok yang bisa diproses (`stok_kosong`)
3. **Membuang minggu yang belum selesai.** Riwayat pada atau sesudah `minggu_mulai` tidak dipakai, dan
   jawabannya memuat peringatan.
4. **Melewati produk yang tidak dikenal.** Produk yang tidak ada di daftar produk dilewati, dengan peringatan.
5. **Menyusun matriks pasangan × minggu.** Minggu tanpa baris dianggap *belum ada data*, bukan nol.
6. **Mengenali awal pencatatan.** Data aplikasi dimulai dari nol, tanpa impor data kasir lama, padahal back-end
   selalu mengirim 52 minggu dan mengisi minggu kosong dengan 0. Minggu-minggu awal yang total penjualan seluruh
   tokonya nol dianggap *belum ada data*, karena toko yang menjual sekitar 1.250 ban per minggu tidak pernah punya
   minggu tanpa penjualan sama sekali. Tanpa langkah ini, toko dengan 3 minggu data diprediksi menjual 110 pcs per
   minggu. Dengan langkah ini, prediksinya 1.436 pcs (riwayat penuh: 1.412), dan jawabannya memberi peringatan
   "Penjualan baru tercatat 3 minggu". Kalau belum ada penjualan sama sekali, jawabannya `422 belum_ada_penjualan`.
7. **Mengisi lead time kosong.** Nilai bawaannya 5 hari untuk ban dan velg, dan 3 hari untuk kategori lain,
   sesuai kontrak.
8. **Mengeluarkan pengaruh musim.** Penjualan dibagi faktor musim (×1,26 untuk Nov–Mar) sebelum laju dasar
   tiap ban ditaksir. Selama riwayat belum memuat minimal 4 minggu musim ramai dan 4 minggu musim sepi,
   dipakai rasio 1,26 dari data DS (`RASIO_MUSIM_BAWAAN`), bukan mengabaikan musim.
9. **Menarik deret pendek ke rata-rata.** Ban yang riwayatnya pendek atau jarang laku ditarik ke laju rata-rata
   semua ban (penyusutan Bayes empiris), supaya satu atau dua penjualan kebetulan tidak membuat prediksinya melonjak.
10. **Musim dan acuan per kategori.** Kalau suatu kategori punya ≥ 20 pasangan, musim dan laju acuannya ditaksir
   khusus untuk kategori itu. Kategori yang lebih kecil memakai acuan semua produk.

## Model: Poisson musiman

Untuk setiap pasangan ban dan cabang *i*:

```
laju_i     = (Σ terjual_i + a) / (Σ faktor_musim_minggu + b)
prediksi_i = laju_i × faktor_musim_minggu_depan
```

- `faktor_musim` bernilai 1,26 untuk Nov–Mar dan 1 di bulan lain. Nilainya ditaksir ulang dari riwayat yang
  dikirim, atau memakai rasio dari data DS kalau riwayatnya belum memuat kedua musim.
- `a` dan `b` adalah parameter sebaran Gamma yang ditaksir dari semua deret (Bayes empiris). Deret yang datanya
  banyak hampir tidak terpengaruh `a` dan `b`. Deret yang datanya sedikit ditarik ke rata-rata.
- **Rentang 80%** diambil dari kuantil Poisson. Kalau data lebih bergejolak dari Poisson, kuantilnya diambil
  dari Binomial Negatif. Ekornya dikalibrasi ulang pada 8 minggu terakhir, terpisah untuk ban laris dan ban
  jarang laku.

Parameter model (laju tiap ban, faktor musim, `a`, `b`, dan ekor rentang) dihitung ulang dari riwayat yang dikirim
setiap kali ada permintaan. Satu permintaan berisi 666 pasangan dan 52 minggu selesai sekitar 0,5 detik pada 1 vCPU.
Karena itu tidak ada berkas bobot model yang perlu dilatih atau disinkronkan, dan model selalu memakai data terbaru.

Yang tetap untuk satu rilis adalah **versi model dan metrik evaluasinya**. Keduanya ditulis backtest ke
`asah_ai/model_terpasang.json`, ikut masuk image, dan dilaporkan `GET /v1/model`. Back-end memanggil kesehatan,
model, lalu prediksi, dan menolak hasilnya kalau `versi_model` ketiganya berbeda, jadi versi tidak boleh berubah
di setiap permintaan. Versi baru muncul hanya kalau backtest dijalankan ulang dan image dibangun ulang.

## Perbandingan model

Sepuluh kandidat diuji dengan cara dan metrik yang sama: enam disusun AE, dan empat meniru metode tim Data Science
(notebook dan `model_output/` di repo DS `capstone-project-bejoban`). Hasil lengkapnya ada di
`laporan/hasil_backtest.md`, dan bisa diulang dengan `uv run python -m asah_ai.backtest --data ../data --keluar laporan`.

| Model | Cara kerja |
|---|---|
| Rata-rata 4 minggu (baseline) | rata-rata penjualan 4 minggu terakhir |
| Rata-rata 13 minggu | rata-rata 13 minggu terakhir |
| **Poisson musiman** | laju jual per ban × faktor musim, dengan penyusutan ke rata-rata |
| SBA + musim | Croston dengan koreksi Syntetos–Boylan, khusus untuk permintaan yang jarang |
| LightGBM | gradient boosting global (objektif Poisson) dengan fitur lag, rata-rata bergerak, musim, merek, ukuran ring, dan cabang |
| LightGBM koreksi Poisson | LightGBM yang hanya mempelajari sisa kesalahan Poisson musiman |
| DS: SARIMA / Prophet / LightGBM total + porsi | metode DS: meramal **total** penjualan semua ban dengan SARIMA, Prophet, atau LightGBM rekursif (regresor musim hujan Nov–Mar), lalu membaginya ke tiap ban menurut porsi penjualan historisnya |
| DS: rata-rata 3 model + porsi | rata-rata ketiga ramalan total di atas, lalu dibagi menurut porsi (ini yang dipakai DS di `rekomendasi_stok_ban.json`) |

**Catatan soal metode DS.** Model di `model_output/` DS dilatih dari data kasir lama (`clean-data.csv`, 8 minggu,
satu cabang) dan dinilai dengan MAE total harian, jadi angkanya tidak bisa dibandingkan langsung. Karena itu
metodenya disalin ke backtest ini dan diuji pada data yang sama dengan kandidat lain. Data kita mingguan, jadi
musiman 7 hari di model DS diganti regresor musim hujan saja (`metode_ds` di `asah_ai/model.py`).

**Metrik:**

- **WAPE mingguan** (metrik utama): total |aktual − prediksi| dibagi total aktual. MAPE tidak dipakai sebagai
  metrik utama karena 47,6% minggu penjualannya nol, sehingga MAPE tidak terdefinisi.
- **WAPE total periode**: kesalahan jumlah 12 minggu per ban. Angka ini paling dekat dengan keputusan
  memesan barang.
- **Bias**: total prediksi dibanding total aktual. Bias negatif berarti model meremehkan penjualan.

**Hasil** (5 titik waktu, masing-masing memprediksi 12 minggu ke depan, dijalankan di Google Colab):

| Model | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) | Selisih WAPE dari yang terendah, rentang 95% | Waktu 5 titik (detik) |
|---|---|---|---|---|---|
| DS: Prophet total + porsi | 47,5 | 15,9 | −0,7 | – | 1,6 |
| DS: rata-rata 3 model + porsi | 47,6 | 16,0 | −0,5 | 0,03 s.d. 0,13 | 1,7 |
| DS: SARIMA total + porsi | 47,6 | 15,9 | 0,6 | 0,04 s.d. 0,16 | 0,8 |
| SBA + musim | 47,6 | 16,2 | −1,5 | 0,04 s.d. 0,18 | 0,3 |
| **Poisson musiman** (dipasang) | **47,7** | **15,9** | 0,6 | 0,11 s.d. 0,24 | 0,03 |
| LightGBM koreksi Poisson | 47,8 | 15,9 | 0,6 | 0,19 s.d. 0,37 | 17,0 |
| DS: LightGBM total + porsi | 48,0 | 16,6 | −1,3 | 0,35 s.d. 0,73 | 0,2 |
| LightGBM | 48,4 | 17,3 | −0,1 | 0,6 s.d. 1,4 | 152,1 |
| Rata-rata 13 minggu | 49,2 | 20,1 | −0,5 | 1,5 s.d. 2,1 | 0,0 |
| Rata-rata 4 minggu (baseline) | 51,8 | 27,4 | −2,7 | 3,8 s.d. 4,8 | 0,0 |

Rentang 95% selisih dihitung dengan bootstrap per produk, bukan per baris, karena minggu-minggu dari produk yang
sama saling berkaitan. Kolom waktu adalah total untuk kelima titik di runtime CPU Google Colab, dan nilainya
berubah mengikuti beban mesin.

**Aturan memilih:**

1. Ambil WAPE mingguan terendah.
2. Kalau rentang 95% selisih dengan model itu memuat nol, berarti selisihnya tidak meyakinkan. Dari model-model
   yang seri, pilih yang paling sederhana.
3. Kalau masih seri, pilih yang WAPE total periodenya terendah, karena jumlah pesanan dihitung dari total kebutuhan
   beberapa minggu.

Aturan ketiga ditambahkan setelah backtest pertama menunjukkan SBA dan Poisson musiman seri. Sebelumnya, pemecah
serinya adalah WAPE mingguan, yang akan memilih SBA hanya karena selisih 0,06 poin, jauh di dalam rentang derau.

**Hasil aturan dan pengecualiannya.** Setelah metode DS ikut diuji, aturan di atas memilih **DS: Prophet total +
porsi**. Selisihnya dari Poisson musiman 0,17 poin WAPE mingguan, dengan rentang 95% 0,11 s.d. 0,24 yang tidak memuat
nol. Layanan **tetap memakai Poisson musiman**. Ini keputusan di luar aturan, diambil setelah melihat hasil, dan
sengaja ditulis di sini supaya pembaca bisa menilainya sendiri. Laporan backtest juga mencatat keduanya:
"pemenang menurut aturan" dan "dipasang di layanan" (`MODEL_TERPASANG` di `asah_ai/backtest.py`).

**Alasan memilih Poisson musiman:**

1. **Selisihnya tidak berarti untuk keputusan toko.** 0,17 poin sama dengan kira-kira 0,2 ban per 100 ban terjual.
   Untuk jumlah pesanan 12 minggu, dasar restock, Poisson musiman dan Prophet + porsi sama-sama 15,9%. Dibanding
   baseline, Poisson musiman jauh lebih baik: 47,7% vs 51,8% per minggu dan 15,9% vs 27,4% untuk jumlah 12 minggu.
2. **Metode DS menganggap porsi tiap ban tidak pernah berubah.** Ramalan total dibagi menurut porsi historis, jadi
   ban yang mulai laris, mulai ditinggal, atau baru masuk katalog tetap diberi porsi lamanya. Di data ini porsi tiap
   ban memang stabil, dan itu yang membuat metode DS unggul tipis. Pada uji ketahanan dengan tren per ban,
   Poisson musiman 47,6 sedangkan Prophet + porsi 49,4. Aplikasi BejoStock mulai dari data kosong dan katalognya
   akan berubah, jadi kondisi ini yang lebih mungkin terjadi.
3. **Bisa memprediksi produk baru.** Poisson musiman menarik produk yang riwayatnya pendek ke laju rata-rata
   (penyusutan). SBA memprediksi nol untuk produk yang belum pernah laku.
4. **Rentang restock langsung dari sebarannya.** Batas q80 dan q95 untuk saran tanggal dan jumlah pesan dihitung
   dari sebaran Poisson atau Binomial Negatif per ban. Metode porsi hanya memberi angka rata-rata.
5. **Ringan untuk server tim.** Hitungannya 0,03 detik untuk kelima titik, tanpa berkas bobot dan tanpa Prophet atau
   cmdstan di image Docker. Model yang lebih rumit (LightGBM) tidak lebih baik: karena penjualan mingguan hampir
   seacak Poisson, fitur lag tidak membawa informasi tambahan.

**Awal musim ramai** (prediksi dibuat 2 Nov 2026, 6 minggu ke depan):

| Model | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| DS: Prophet total + porsi | 43,2 | 18,8 | −4,0 |
| DS: rata-rata 3 model + porsi | 43,2 | 18,4 | −2,1 |
| DS: SARIMA total + porsi | 43,3 | 18,4 | −1,4 |
| **Poisson musiman** | **43,3** | **18,4** | −1,4 |
| DS: LightGBM total + porsi | 43,3 | 18,4 | −0,9 |
| LightGBM koreksi Poisson | 43,4 | 18,4 | −1,6 |
| SBA + musim | 43,5 | 18,8 | −2,8 |
| LightGBM | 43,9 | 19,9 | −3,4 |
| Rata-rata 13 minggu | 47,5 | 29,3 | −21,8 |
| Rata-rata 4 minggu (baseline) | 50,8 | 35,1 | −22,5 |

Rata-rata bergerak meremehkan penjualan sekitar 22% saat musim ramai mulai, karena belum melihat kenaikan musim.
Kalau dipakai untuk memesan, stok ban laris akan kurang tepat di bulan paling ramai. Model yang memakai musim
berada dalam selisih 0,3 poin satu sama lain.

**Uji ketahanan.** Data yang asli hanya satu, jadi keempat skenario berikut dibuat dari data penjualan tetapi
sengaja dibuat berbeda: penjualan lebih bergejolak, ada tren naik atau turun per ban, musim yang berbeda tiap ban,
dan stok yang sering kosong. WAPE mingguan:

| Model | Data penjualan | Lebih bergejolak | Tren per ban | Musim beda tiap ban | Stok sering kosong | Rata-rata |
|---|---|---|---|---|---|---|
| SBA + musim | 47,6 | 66,3 | 48,2 | 48,9 | 57,5 | **53,7** |
| **Poisson musiman** | 47,7 | 66,4 | **47,6** | 49,7 | 57,6 | **53,8** |
| LightGBM koreksi Poisson | 47,8 | 66,7 | 48,9 | 49,7 | 57,6 | 54,1 |
| DS: Prophet total + porsi | 47,5 | 66,1 | 49,4 | 49,8 | 57,9 | 54,2 |
| DS: rata-rata 3 model + porsi | 47,6 | 66,3 | 49,5 | 49,8 | 57,6 | 54,2 |
| DS: SARIMA total + porsi | 47,6 | 66,4 | 49,5 | 49,8 | 57,6 | 54,2 |
| DS: LightGBM total + porsi | 48,0 | 66,4 | 49,8 | 49,7 | 57,6 | 54,3 |
| LightGBM | 48,4 | 66,7 | 49,2 | 49,7 | 58,5 | 54,5 |
| Rata-rata 13 minggu | 49,2 | 68,1 | 47,8 | 50,2 | 59,3 | 54,9 |
| Rata-rata 4 minggu (baseline) | 51,8 | 71,4 | 48,9 | 52,1 | 62,2 | 57,3 |

Begitu data tidak lagi seperti data asli, keunggulan metode DS hilang. Poisson musiman dan SBA tetap di urutan
teratas.

## Pengujian pada data yang disisihkan

Pengujian memakai backtest dengan titik awal bergulir (*rolling origin*):

- Di setiap titik (minggu ke-24, 28, 32, 36, dan 40), model hanya melihat riwayat **sebelum** titik itu.
  Dua belas minggu sesudahnya disisihkan sebagai data uji.
- Setelan model juga dipilih hanya dari riwayat sebelum titik, dengan menyembunyikan 8 minggu terakhirnya sebagai
  data validasi. Data uji tidak pernah dipakai untuk memilih apa pun.
- Fungsi model hanya menerima matriks riwayat sampai titik prediksi, jadi data masa depan tidak bisa bocor
  (`asah_ai/model.py`).

Metriknya sesuai jenis tugas, yaitu peramalan jumlah:

| Uji | Hasil Poisson musiman |
|---|---|
| WAPE mingguan, 5 titik × 12 minggu | 47,7% (baseline 51,8%) |
| WAPE total 12 minggu | 15,9% (baseline 27,4%) |
| Cakupan rentang 80%, ban jarang laku | 81,0% |
| Cakupan rentang 80%, ban laris (≥ 2 per minggu) | 81,4% |

Angka inilah yang dilaporkan `GET /v1/model` dan disimpan back-end di tabel `model_forecast`. Isinya `wape`,
`mape`, dan `wape_baseline` (rata-rata 4 minggu). MAPE hanya dihitung pada minggu yang ada penjualannya.

## Penyetelan dan pengaruhnya

Semua angka di bagian ini berasal dari backtest yang sama (5 titik × 12 minggu) dan tercatat di
`laporan/hasil_backtest.md`.

**Bobot data lama (`waktu_paruh`).** Setelan ini dipilih otomatis di setiap titik dengan menyembunyikan 8 minggu
terakhir dari riwayat yang tersedia. Pilihan yang diuji adalah semua minggu sama berat, atau bobot yang mengecil
setengahnya tiap 26, 13, atau 6 minggu.

| Setelan | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| Dipilih otomatis per titik | 47,7 | 15,9 | 0,6 |
| **Semua minggu sama berat (dipakai layanan)** | **47,7** | **15,9** | 0,6 |
| Waktu paruh 26 minggu | 47,8 | 16,0 | 0,5 |
| Waktu paruh 13 minggu | 47,9 | 16,3 | 0,5 |
| Waktu paruh 6 minggu | 48,5 | 17,7 | 0,3 |

Pemilihan otomatis memilih "semua minggu sama berat" di kelima titik. Makin besar bobot untuk minggu-minggu
terakhir, makin buruk hasilnya, karena laju jual tiap ban stabil sepanjang tahun. Mengikuti minggu terakhir
justru membuat model terbawa derau. Karena itu layanan memakai setelan ini secara tetap.

**Penyusutan ke rata-rata.** Pada ban dengan riwayat penuh, penyusutan tidak berpengaruh: WAPE 47,7% dengan
penyusutan dan 47,6% tanpanya. Kegunaannya baru terlihat pada produk baru. Untuk menguji ini, 30% deret dipilih
acak dan riwayatnya disembunyikan kecuali *k* minggu terakhir:

| Riwayat produk baru | WAPE total 12 minggu, dengan penyusutan | tanpa penyusutan | WAPE mingguan, dengan | tanpa |
|---|---|---|---|---|
| 1 minggu | **41,0** | 46,1 | 58,7 | 57,6 |
| 2 minggu | **31,5** | 33,1 | 52,1 | 51,0 |
| 4 minggu | **25,7** | 26,3 | 49,0 | 48,5 |
| 8 minggu | 20,2 | 20,3 | 46,7 | 46,4 |
| 13 minggu | 17,4 | 17,4 | 45,6 | 45,4 |

Penyusutan menurunkan galat jumlah 12 minggu untuk produk yang riwayatnya baru 1–4 minggu, misalnya dari 46,1%
menjadi 41,0% untuk produk berumur seminggu. Jumlah inilah yang dipakai untuk menghitung pesanan. Galat
mingguannya sedikit naik, sekitar 1 poin, karena prediksi ditarik ke rata-rata dan tidak lagi mengikuti satu
minggu yang kebetulan. Mulai 8 minggu, pengaruhnya hilang. Layanan tetap memakai penyusutan karena
rekomendasi restock bergantung pada jumlah, bukan pada minggu per minggu.

**Asumsi musim ramai.** Bulan-bulan yang dianggap ramai diuji satu per satu:

| Asumsi | WAPE mingguan (%) | WAPE total periode (%) | Bias (%) |
|---|---|---|---|
| **Nov–Mar (dipakai)** | **47,7** | **15,9** | 0,6 |
| Okt–Mar | 49,0 | 17,0 | 4,4 |
| Nov–Apr | 47,7 | 15,9 | 0,0 |
| Tanpa musim | 50,1 | 20,0 | 10,0 |

Tanpa faktor musim, WAPE naik 2,4 poin. Nov–Apr setara dengan Nov–Mar, jadi batas akhir musim masih perlu
dipastikan ke pemilik toko.

**Kalibrasi rentang 80%.** Penjualan selalu bulat, jadi kuantil 10% dan 90% sebaran Poisson mencakup lebih dari
80% kejadian. Ekor rentang dikalibrasi pada 8 minggu terakhir, terpisah untuk dua kelompok. Kalau satu ekor
dipakai untuk semua ban, rentang ban laris menjadi terlalu sempit (sekitar 66%).

| Kelompok | Cakupan sebelum kalibrasi | Sesudah kalibrasi |
|---|---|---|
| Laku < 2 per minggu | 94,7% | 81,0% |
| Laku ≥ 2 per minggu | 88,1% | 81,4% |

**Kandidat lain juga disetel dengan cara yang sama.** Grid untuk LightGBM adalah jumlah daun 7–63 dan jumlah
pohon 300–800. Untuk SBA, grid-nya alfa 0,03–0,2. Semuanya dipilih otomatis di setiap titik, sehingga
perbandingannya adil: setiap model diuji dengan setelan terbaiknya.

## Keseimbangan data

Tugas ini peramalan jumlah, bukan klasifikasi, jadi tidak ada kelas yang perlu diseimbangkan. Padanannya adalah
banyaknya minggu tanpa penjualan (47,6%) dan banyaknya ban yang jarang laku. Ini ditangani tanpa oversampling
atau undersampling, karena keduanya akan mengubah volume penjualan yang justru ingin diprediksi:

- Sebaran Poisson memodelkan minggu nol secara wajar, jadi minggu nol tidak perlu dibuang atau diberi bobot khusus.
- Ban yang jarang laku ditarik ke rata-rata, supaya satu penjualan kebetulan tidak membuat prediksinya melonjak.
- Kalibrasi rentang dilakukan terpisah untuk ban laris dan ban jarang laku, supaya kelompok yang besar tidak
  menentukan hasil kelompok yang kecil.
- Metrik utama adalah WAPE, yang tetap terdefinisi pada minggu nol. MAPE hanya dihitung pada minggu yang ada
  penjualannya.

## Rekomendasi restock

Rekomendasi dihitung dari prediksi, stok sekarang, batas minimum, dan lead time (`asah_ai/restock.py`):

- **Target stok:** cukup dengan peluang 95% untuk masa lead time ditambah 7 hari, yaitu sampai perhitungan
  mingguan berikutnya.
- **`prediksi_kebutuhan`:** rata-rata kebutuhan selama lead time, dibulatkan ke atas.
- **`safety_stock`:** target dikurangi kebutuhan. Jadi `saran_jumlah` = kebutuhan + safety stock − stok, dan tidak
  pernah negatif. Rumus ini sama dengan rumus di aplikasi.
- **`saran_tanggal`:** hari terakhir memesan supaya stok cukup sampai kiriman datang, dengan peluang 80%. Tanggal
  dan jumlah sengaja memakai peluang berbeda. Kalau tanggal juga memakai 95%, hampir semua ban akan terlihat
  mendesak hari ini.
- **`batas_minimum`** dari pemilik selalu dihormati kalau nilainya lebih dari nol.
- **`penjelasan`:** kalimat pendek (≤ 300 karakter) yang menyebut laju jual, kapan stok habis, dan kapan harus
  memesan. Ditulis Gemini (bagian berikut). Kalau Gemini tidak tersedia, dipakai templat
  (`jelaskan` di `restock.py`), misalnya: *"Diperkirakan laku sekitar 2,5 pcs per minggu. Stok 2 pcs diperkirakan
  habis sekitar 24 Des. Pesan 6 pcs hari ini, karena kiriman butuh sekitar 5 hari."*

## Penjelasan dengan AI generatif

Fitur ini memenuhi checklist Gen AI "fitur tambahan generatif AI dengan API model proprietary". Kodenya ada di
`asah_ai/generatif.py`.

**Pembagian tugas.** Model Poisson musiman menghitung semua angka. Gemini hanya merangkai angka yang sudah jadi
menjadi kalimat, jadi angka rekomendasi tidak pernah berubah karena AI. Alurnya:

```
back-end ──POST /v1/prediksi──▶ layanan AI ──▶ model Poisson musiman: prediksi dan restock (angka)
                                     │
                                     ├──▶ fakta per rekomendasi (angka dan tanggal saja)
                                     │         └──▶ Gemini API, berkelompok 120 rekomendasi per panggilan
                                     │                   └──▶ periksa tiap kalimat
                                     │                          ├─ lolos  → penjelasan dari Gemini
                                     │                          └─ gagal  → penjelasan templat
back-end ◀──── jawaban (sama seperti kontrak) ─┘   back-end menyimpannya di kolom penjelasan_ai
```

**Mengapa Gemini.** Gemini API punya tier gratis yang cukup untuk perhitungan mingguan, mendukung jawaban JSON
dengan skema, dan punya SDK Python resmi (`google-genai`). Model bawaannya `gemini-3.1-flash-lite`, dipilih dari
perbandingan di bawah. Model bisa diganti lewat env `GEMINI_MODEL`.

**Prompt terstruktur** (`SISTEM`, `CONTOH`, `SKEMA` di `generatif.py`):

1. *Instruksi sistem* menjelaskan arti setiap fakta dan 7 aturan menulis: bahasa Indonesia sehari-hari, paling
   panjang 220 karakter, selalu menyebut laku dan stok, hanya memakai angka dari fakta (laju "1 pcs tiap 3 minggu"
   tidak boleh diubah ke desimal), wajib menyebut jumlah dan tenggat kalau perlu pesan, wajib bilang "belum perlu
   pesan" kalau saran 0, menyebut riwayat pendek, dan tanpa merek atau markdown.
2. *Contoh few-shot*: dua pasang contoh masukan dan jawaban berisi lima rekomendasi: pesan hari ini, pesan nanti,
   belum perlu pesan, stok kosong yang hampir tidak pernah laku, stok kosong dengan riwayat pendek, musim hujan,
   dan barang yang jarang laku. Tes memastikan setiap contoh lolos pemeriksaan yang sama.
3. *Skema JSON* untuk jawaban: `{"hasil": [{"id", "penjelasan"}]}`, satu butir untuk setiap rekomendasi.

Contoh fakta yang dikirim untuk satu rekomendasi:

```json
{"id": 0, "laku": "sekitar 2,5 pcs per minggu", "stok": 1, "perkiraan_habis": "16 Des", "saran_jumlah": 4,
 "pesan_paling_lambat": "15 Des", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"}
```

**Pemeriksaan setiap kalimat** (`periksa`). Kalimat ditolak dan diganti templat kalau:

- panjangnya di luar 20–300 karakter, memuat markdown, tautan, atau kata bahasa Inggris;
- memuat angka yang tidak ada di fakta, misalnya angka yang dibulatkan, dihitung ulang, atau tahun;
- perlu pesan tetapi tidak menyebut jumlah pesan dan tenggatnya, atau malah bilang belum perlu pesan;
- tidak perlu pesan tetapi tidak bilang belum perlu pesan;
- riwayatnya masih pendek tetapi kalimatnya tidak menyebut bahwa angkanya masih kasar.

**Lambat, kuota habis, dan galat.** Back-end menunggu paling lama 120 detik, jadi:

- Semua panggilan Gemini dibatasi 45 detik secara keseluruhan (`GEMINI_BATAS_DETIK`, paling lama 90). Retry
  otomatis SDK dimatikan, karena bawaannya bisa mengulang 4 kali dengan jeda sampai 60 detik.
- Kelompok dikirim mulai dari rekomendasi yang paling mendesak (perlu pesan, tenggat terdekat). Kalau waktu habis,
  rekomendasi terpenting sudah mendapat kalimat dari Gemini.
- Jawaban 429 (kuota habis atau terlalu banyak permintaan) menghentikan pengiriman kelompok berikutnya, supaya
  kuota tidak makin terkuras. Galat lain (jaringan, 5xx, JSON rusak) diulang sekali kalau sisa waktu masih lebih
  dari 10 detik.
- Kalimat yang sudah jadi disimpan di memori selama layanan menyala. Kalau owner menekan "Perbarui prediksi"
  dua kali di hari yang sama, Gemini tidak dipanggil ulang dan kuota hemat.
- Rekomendasi yang tidak mendapat kalimat dari Gemini tetap memakai templat, dan `peringatan` menyebut jumlah serta
  alasannya, misalnya: *"Penjelasan AI generatif dipakai untuk 120 dari 666 rekomendasi. Sisanya memakai
  penjelasan templat karena batas kuota Gemini sedang tercapai."* Prediksi tetap tersimpan, jadi kegagalan Gemini tidak
  pernah membuat halaman forecasting kosong.

**Data yang dikirim ke Gemini.** Hanya fakta di atas: angka, tanggal, dan musim. Kode produk, cabang, merek,
ukuran, harga, dan data pelanggan tidak dikirim (dites). Ini penting karena data di tier gratis Gemini API dipakai
Google untuk memperbaiki produknya.

**Setelan** (env container `asah-ai`):

| Env | Bawaan | Arti |
|---|---|---|
| `GEMINI_API_KEY` | kosong | kunci dari Google AI Studio. Kosong berarti fitur generatif mati dan semua penjelasan memakai templat |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | model Gemini |
| `GEMINI_BATAS_DETIK` | `45` | batas waktu semua panggilan Gemini per prediksi (5–90) |
| `GEMINI_UKURAN_KELOMPOK` | `120` | rekomendasi per panggilan (666 rekomendasi = 6 panggilan) |
| `GEMINI_PARALEL` | `6` | panggilan yang berjalan bersamaan |

**Pemilihan model dan hasil uji dengan Gemini sungguhan** (20 Des 2026, Colab, tier gratis, data DS lengkap 666
rekomendasi, pemeriksaan yang sama untuk semua model). Daftar model diambil dari model yang benar-benar tersedia untuk
kunci tim:

| Model | Kalimat Gemini yang lolos | Waktu 666 rekomendasi | Catatan |
|---|---|---|---|
| **`gemini-3.1-flash-lite`** (dipilih) | **666 dari 666, tiga kali berturut-turut** | 13–30 detik | kalimat paling ringkas (median 86–98 karakter) dan bervariasi |
| `gemini-3.5-flash-lite` | 625–666 dari 666 (93,8–100%) | 12–15 detik | kadang menulis tenggat "paling lambat 21 Des" (besok) untuk barang yang harus dipesan hari ini, ditolak pemeriksaan; kalimat lebih panjang dan hampir selalu dibuka "Musim hujan membuat…"; sekali dijawab 503 |
| `gemma-4-26b-a4b-it` | 12 dari 666 | lewat batas 45 detik | lambat, kuota per menit kecil, sebagian jawaban rusak |
| `gemini-3.8-flash` | 0 | – | server penuh (503 dan 504) di tier gratis saat diuji |
| `gemini-2.5-flash-lite` | 0 | – | ditolak 400: instruksi sistem tidak didukung di versi API yang dipakai SDK |

Waktu 3.1-flash-lite naik turun mengikuti beban server Gemini, tetapi masih di bawah batas 45 detik. Kalau lewat,
rekomendasi yang belum selesai memakai templat.

Prompt juga diperbaiki dari hasil uji. Pada prompt pertama (`penjelasan-v1`), 3.1-flash-lite mendapat 650–660 dari
666 (97,6–99,1%). Kalimat yang ditolak hampir semuanya karena tiga hal: laju "1 pcs tiap 3 minggu" diubah sendiri
menjadi "0,3 pcs per minggu", stok kosong dengan riwayat pendek tidak menyebut angkanya masih kasar, dan barang yang
tidak perlu dipesan hanya dijawab "Belum perlu pesan.". Ketiganya ditambahkan ke aturan dan contoh few-shot
(`penjelasan-v2`), lalu hasilnya menjadi 666 dari 666 pada tiga putaran berturut-turut. Angka rekomendasi selalu sama persis dengan mode templat, dan
perhitungan ulang dalam satu masa layanan tidak memanggil Gemini lagi (cache).

Contoh kalimat yang lolos:

- *"Stok 5 pcs akan habis 28 Des dengan penjualan 4,3 pcs per minggu. Pesan 7 pcs hari ini."*
- *"Laku sekitar 0,5 pcs per minggu, stok 1 pcs habis 2 Jan. Pesan 2 pcs paling lambat 22 Des."*
- *"Ban ini laku sekitar 1 pcs tiap 3 minggu, stok sisa 1 pcs dan akan habis 6 Jan. Pesan 1 pcs paling lambat
  29 Des karena musim hujan buat penjualan ramai."*

Catatan jujur dari uji ini:

- Pada uji pertama dengan kelompok 60 (12 panggilan), menjalankan dua perhitungan berturut-turut dalam satu menit
  terkena 429 dari batas per menit tier gratis: hanya 240 dari 666 yang mendapat kalimat Gemini dan sisanya templat.
  Cadangan bekerja benar, tetapi karena itu kelompok diperbesar menjadi 120 (6 panggilan). Setelah itu tidak ada 429.
- Pemeriksaan menjamin angka, jumlah pesan, dan tenggat benar, tetapi tidak bisa menilai logika kalimat. Kadang Gemini
  mengaitkan musim hujan secara longgar, misalnya *"habis 7 Jan karena musim hujan"*. Kalimat seperti ini tetap benar
  angkanya, jadi dibiarkan.

**Uji menyeluruh dengan aplikasi** (Colab: MySQL 8, aplikasi Next.js dari branch ini, layanan AI, dan Gemini
sungguhan):

- Typecheck, lint, dan `npm test` aplikasi lulus (370 tes, termasuk tes MySQL). Build produksi lulus.
- Aplikasi baru tanpa penjualan: tombol **Perbarui prediksi** menampilkan *"Prediksi gagal diperbarui – Layanan AI
  menolak data prediksi."* dalam beberapa detik, tanpa merusak halaman.
- Setelah 20 minggu transaksi uji: tombol yang sama selesai dalam 7 detik. 18 dari 18 rekomendasi di tabel
  `rekomendasi_restock` berisi kalimat Gemini, dan kotak **Penjelasan AI** di rincian rekomendasi menampilkannya.
- Pemicu jadwal (`/api/forecasting/perbarui`) menjawab 200 dalam 1–2 detik karena kalimat diambil dari cache, dan
  kunci jadwal yang salah ditolak 401.
- Tanggal habis di penjelasan sama dengan kartu **Perkiraan habis** di halaman (keduanya memakai
  hari ini + floor(stok / laju harian)).

## REST API

Kontraknya ada di `KONTRAK-API-AI.md`. Semua alamat membutuhkan header `X-Api-Key` yang isinya sama dengan env
`AI_API_KEY`. Ini kunci bersama antara back-end dan layanan ini, bukan kunci API layanan AI pihak luar.

| Metode | Alamat | Kegunaan |
|---|---|---|
| `GET` | `/v1/kesehatan` | cek layanan hidup, beserta versi model terpasang |
| `POST` | `/v1/prediksi` | menghitung prediksi mingguan dan rekomendasi restock |
| `GET` | `/v1/model` | info model terpasang dan metrik evaluasinya, tersedia sejak container menyala |
| `GET` | `/docs` | dokumentasi Swagger yang bisa langsung dicoba: tekan **Authorize**, isi kunci, lalu **Try it out** |

Kode galat selalu berbentuk `{"galat": {"kode": "...", "pesan": "..."}}`:

| Status | Kode | Arti |
|---|---|---|
| 400 | `format_salah` | bentuk JSON atau tipe data salah |
| 401 | `kunci_salah` | `X-Api-Key` tidak ada atau salah |
| 422 | `stok_ganda`, `riwayat_ganda`, `bukan_senin`, `riwayat_kosong`, `stok_kosong`, `belum_ada_penjualan` | isi data tidak bisa diproses |
| 500 | `galat_layanan` | galat tak terduga di layanan |

**Catatan untuk back-end:**

- `versi_model` sama di ketiga alamat selama satu rilis, misalnya `poisson-20261218`. Urutan kesehatan → model →
  prediksi yang dipakai back-end sudah diuji dengan validator `jawaban-ai.ts`.
- Minggu kosong ditulis `0`, sesuai kontrak. Minggu awal yang seluruh tokonya nol dianggap belum ada data
  (lihat preprocessing langkah 6).
- Metrik di `GET /v1/model` selalu berupa angka.
- `prediksi_kebutuhan` adalah kebutuhan selama lead time, sesuai kontrak, bukan prediksi 4 minggu.
- Layanan tidak menyimpan status, jadi boleh dijalankan lebih dari satu proses.
- Pesanan yang sudah dikirim tetapi belum datang belum ada di kontrak. Untuk ban dengan lead time lebih dari 7 hari,
  saran yang sama bisa muncul dua kali.
- Dengan Gemini aktif, `POST /v1/prediksi` bisa memakan waktu sampai sekitar 50 detik (batas Gemini 45 detik
  ditambah hitungan model), masih di bawah batas tunggu back-end 120 detik. Bentuk jawaban tidak berubah.

## Menjalankan

Dengan [uv](https://docs.astral.sh/uv/):

```bash
uv sync
AI_API_KEY=kunci-lokal GEMINI_API_KEY=kunci-gemini uv run uvicorn --factory asah_ai.api:buat_app --port 8000
```

Dengan Docker (container mendengarkan di port 8000):

```bash
docker build -t asah-ai .
docker run --rm -p 8000:8000 -e AI_API_KEY=kunci-lokal -e GEMINI_API_KEY=kunci-gemini asah-ai
```

`GEMINI_API_KEY` dibuat gratis di [Google AI Studio](https://aistudio.google.com/apikey). Tanpa kunci ini layanan
tetap jalan dan semua penjelasan memakai templat. Seperti `AI_API_KEY`, kunci ini hanya diisi di env server dan
tidak boleh masuk GitHub.

Kunci untuk server dibuat dengan `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`, lalu
dibagikan ke back-end secara pribadi. Jangan simpan kunci ini di GitHub. Layanan menolak menyala kalau
`AI_API_KEY` kosong.

Contoh permintaan memakai `contoh/permintaan_kecil.json`, yang berisi data karangan tanpa data toko:

```bash
curl -H "X-Api-Key: kunci-lokal" -H "Content-Type: application/json" \
  --data-binary @contoh/permintaan_kecil.json http://localhost:8000/v1/prediksi
curl -H "X-Api-Key: kunci-lokal" http://localhost:8000/v1/model
```

Uji di container dengan batas 1 vCPU dan data lengkap (666 pasangan × 52 minggu): status healthy, jawaban dalam
0,5–1,1 detik, memori 140–280 MB (batas container yang dicoba 512 MB).

**Pengembangan:**

```bash
uv run pytest                                                # 115 tes, tanpa memanggil Gemini sungguhan
uv run python -m asah_ai.backtest --data ../data --keluar laporan  # 5–11 menit, juga memperbarui versi model
```

Di macOS, LightGBM (hanya untuk backtest, tidak ikut ke image) butuh `brew install libomp`.

Tes dan backtest juga bisa dijalankan di Google Colab tanpa memasang apa pun di laptop: buka
`colab/uji_layanan_colab.ipynb`, unggah zip folder `ai/` (tanpa `.venv`) dan tiga CSV data, lalu jalankan semua sel.

## Batasan

- Pola mingguan dan per cabang di data latih disusun tim DS dari laporan penjualan, bukan catatan transaksi harian.
  Hasil backtest menunjukkan model mana yang paling cocok untuk data ini, tetapi perlu diuji ulang setelah aplikasi
  mengumpulkan 12–26 minggu transaksi sungguhan.
- Riwayat baru 52 minggu, jadi musim ramai baru terlihat satu kali. Asumsi Nov–Mar perlu dipastikan ke pemilik
  toko. Asumsi ini bisa diubah di `BULAN_RAMAI` (`asah_ai/model.py`).
- Penjualan yang hilang karena stok kosong tidak tercatat. Untuk ban yang sering kosong, prediksinya cenderung
  terlalu rendah.
- WAPE mingguan sekitar 48% terdengar besar, tetapi wajar untuk barang yang separuh minggunya tidak laku.
  Kesalahan jumlah 12 minggu, yang dipakai untuk memesan barang, sekitar 16%.
- Data aplikasi dimulai dari nol. Di bulan-bulan pertama prediksi lebih kasar, dan faktor musim memakai rasio
  dari data DS sampai kedua musim terlihat di data aplikasi.
- Karena back-end mengisi minggu kosong dengan 0, produk baru yang ditambahkan setelah toko mulai mencatat tidak
  bisa dibedakan dari produk yang tidak laku. Prediksinya ditarik ke rata-rata dan baru menyesuaikan setelah
  beberapa minggu.
- Tidak ada efek Lebaran atau hari libur yang terlihat di data, jadi model tidak memakainya.
- Pesanan yang masih dalam perjalanan belum ikut dihitung (lihat catatan untuk back-end).
- Penjelasan ditulis saat prediksi dihitung (biasanya Senin), sedangkan kartu **Perkiraan habis** di halaman dihitung
  ulang dengan stok terbaru setiap kali dibuka. Kalau stok berubah di tengah minggu, tanggal di penjelasan bisa
  berbeda dari kartu sampai prediksi diperbarui.
- Kualitas kalimat Gemini tidak bisa dijamin 100%. Pemeriksaan dibuat ketat, jadi kalimat yang ragu-ragu lebih baik
  diganti templat daripada menampilkan angka yang salah. Akibatnya sebagian rekomendasi bisa tetap memakai templat.
- Tier gratis Gemini punya batas permintaan per menit dan per hari, dan datanya dipakai Google. Karena itu yang
  dikirim hanya angka tanpa identitas produk. Kalau toko ingin data tidak dipakai Google, aktifkan billing
  (tier berbayar).

## Library dan sumber

| Item | Kegunaan | Sumber |
|---|---|---|
| Data penjualan Bejo Ban | data riwayat, stok, dan produk | tim Data Science A26-CS233 (data primer dari toko) |
| FastAPI | REST API dan dokumentasi Swagger | https://fastapi.tiangolo.com |
| Pydantic | validasi format permintaan | https://docs.pydantic.dev |
| Uvicorn | server ASGI | https://www.uvicorn.org |
| NumPy | perhitungan model | https://numpy.org |
| pandas | menyusun riwayat mingguan | https://pandas.pydata.org |
| SciPy | kuantil Poisson dan Binomial Negatif | https://scipy.org |
| Gemini API (`gemini-3.1-flash-lite`) | AI generatif untuk `penjelasan` rekomendasi | https://ai.google.dev/gemini-api/docs |
| google-genai | SDK Python resmi Gemini API | https://pypi.org/project/google-genai |
| LightGBM | kandidat pembanding (hanya backtest) | https://lightgbm.readthedocs.io |
| statsmodels (SARIMAX), Prophet | meniru metode DS sebagai kandidat pembanding (hanya backtest) | https://www.statsmodels.org, https://facebook.github.io/prophet |
| Notebook dan `model_output/` tim DS | metode pembanding SARIMA, Prophet, LightGBM total + porsi | repo `muchammadwr/capstone-project-bejoban` |
| scikit-learn | tidak dipanggil langsung; di macOS menyediakan libomp untuk LightGBM (hanya backtest) | https://scikit-learn.org |
| pytest, HTTPX | pengujian | https://docs.pytest.org, https://www.python-httpx.org |
| uv | pengelola paket dan lockfile | https://docs.astral.sh/uv |
| Docker image `python:3.12-slim` | dasar container | https://hub.docker.com/_/python |
| Metode SBA | kandidat pembanding | Syntetos, A. A. & Boylan, J. E. (2005). The accuracy of intermittent demand estimates. *International Journal of Forecasting*, 21(2), 303–314. |
| WAPE, backtest bergulir | cara evaluasi | Hyndman, R. J. & Athanasopoulos, G. *Forecasting: Principles and Practice* (3rd ed.), https://otexts.com/fpp3 |

## Struktur folder

```
ai/
├── asah_ai/
│   ├── api.py         alamat HTTP, kunci, format galat, Swagger
│   ├── layanan.py     validasi dan preprocessing permintaan, menyusun jawaban
│   ├── peramalan.py   prediksi, rentang 80%, metrik langsung
│   ├── restock.py     rekomendasi restock dan penjelasan templat
│   ├── generatif.py   penjelasan dari Gemini: prompt, pemeriksaan kalimat, batas waktu, cadangan templat
│   ├── uji_gemini.py  alat uji dengan Gemini sungguhan (tidak dipakai layanan)
│   ├── model.py       semua kandidat model dan pemilihan setelan
│   ├── info_model.py  membaca versi dan metrik model terpasang
│   ├── model_terpasang.json  versi dan metrik dari backtest terakhir (dibuat otomatis)
│   ├── data.py        membaca CSV untuk backtest
│   └── backtest.py    perbandingan model, menulis laporan/ dan model_terpasang.json
├── laporan/           hasil_backtest.md dan .csv (dibuat otomatis)
├── contoh/            contoh permintaan tanpa data toko
├── tests/             115 tes
├── Dockerfile
└── pyproject.toml, uv.lock
```
