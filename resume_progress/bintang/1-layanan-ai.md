# 1. Layanan AI prediksi dan restock (Bintang)

Branch: `fitur/layanan-ai`
Tanggal: 20 Desember 2026

**Status:** layanan FastAPI di `ai/` sesuai [kontrak v1](../../KONTRAK-API-AI.md), termasuk penjelasan restock
dari Gemini API dengan cadangan templat. Sudah diuji dengan validator `jawaban-ai.ts` dari `main`. Belum
dijalankan di server; menjalankan container `asah-ai` adalah bagian FS sesuai kontrak.

## Isi

| Bagian | Tempat |
|---|---|
| Model Poisson musiman: laju jual per produk dan cabang, ditarik ke rata-rata bila datanya sedikit, dikali faktor musim hujan (Nov–Mar) | `ai/asah_ai/model.py`, `peramalan.py` |
| Rekomendasi restock dan `penjelasan` templat (≤ 300 karakter) | `ai/asah_ai/restock.py` |
| `penjelasan` dari Gemini API: prompt terstruktur dengan few-shot, pemeriksaan angka, batas waktu 45 detik, berhenti saat kuota habis, cadangan templat | `ai/asah_ai/generatif.py` |
| API `GET /v1/kesehatan`, `GET /v1/model`, `POST /v1/prediksi`, Swagger di `/docs` | `ai/asah_ai/api.py`, `layanan.py` |
| Backtest 10 kandidat (5 titik × 12 minggu) | `ai/asah_ai/backtest.py`, hasil di `ai/laporan/` |
| Tes (175), termasuk Gemini tiruan yang lambat, kuota habis, galat, dan mengarang angka | `ai/tests/` |
| Image Docker, port 8000, butuh env `AI_API_KEY`, opsional `GEMINI_API_KEY` | `ai/Dockerfile` |

Uji Gemini sungguhan pada data DS: 666 dari 666 rekomendasi mendapat kalimat Gemini (tiga putaran berturut-turut,
13–30 detik). `gemini-3.1-flash-lite` dipilih setelah dibandingkan dengan empat model Gemini/Gemma lain.
Uji menyeluruh di Colab (MySQL, aplikasi dari branch ini, layanan AI, Gemini): tombol Perbarui prediksi berhasil,
18 dari 18 rekomendasi tersimpan dengan kalimat Gemini, `npm test` 370 lulus, build lulus.

Hasil backtest: WAPE mingguan 47,7% lawan baseline rata-rata 4 minggu 51,8%. Galat total 12 minggu 15,9%
lawan 27,4%. Rincian dan alasan pemilihan model ada di README inti, bagian "Layanan AI".

## Jawaban untuk pertanyaan di `andrew/3-integrasi-ai.md`

- **Produk baru lawan produk tanpa penjualan.** Minggu awal yang seluruh tokonya nol dianggap belum ada data,
  jadi aplikasi yang baru mulai mencatat tidak dihitung sebagai 52 minggu tanpa penjualan. Produk yang
  ditambahkan setelah toko mulai mencatat belum bisa dibedakan dari produk yang tidak laku; prediksinya
  ditarik ke rata-rata semua produk. Kalau nanti dibutuhkan, kontrak bisa ditambah tanggal mulai dijual
  per produk.
- **Kode yang dilewati.** Tetap lewat teks `peringatan` yang menyebut kode utuh, sesuai cara back-end
  sekarang.
- **Merek dan ukuran kosong.** `null` diterima. Lead time kosong memakai 5 hari untuk Ban dan Velg serta
  3 hari untuk kategori lain.

## Yang belum

- Pesanan yang sudah dikirim tetapi belum diterima belum masuk kontrak, jadi saran untuk barang dengan lead
  time lebih dari 7 hari bisa muncul dua kali.
- Asumsi musim ramai November–Maret perlu dipastikan ke pemilik toko.
- `AI_API_KEY` server dibuat AE dan dibagikan ke FS secara pribadi, tidak lewat GitHub. `GEMINI_API_KEY`
  juga diisi di env container `asah-ai` saja, tidak di `.env` aplikasi dan tidak di GitHub.
