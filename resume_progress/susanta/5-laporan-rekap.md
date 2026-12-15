# Laporan dan rekap

Tanggal: 15 Desember 2026. Branch: `fitur/kasir-transaksi`. Basis: `682e9ad`.

## Penggunaan

- Menu **Laporan dan rekap** tersedia bagi owner di `/laporan`. Admin tidak mendapat menu dan tidak boleh membaca endpoint laporan.
- Filter tanggal kalender WIB, cabang atau semua cabang, serta rekap penjualan harian/bulanan. Awal tampilan adalah tanggal 1 bulan berjalan sampai hari ini. Maksimal 366 hari inklusif; tanggal tidak valid atau terbalik ditolak.
- API: `GET /api/v1/laporan?dari=YYYY-MM-DD&sampai=YYYY-MM-DD&kelompok=harian`. Opsional `cabangId` dan `halamanStok`. Respons JSON memakai `no-store`; nominal dan agregat kuantitas berupa string integer.
- Rekap bulanan tetap mengikuti rentang tanggal yang dipilih, sehingga tanggal pertengahan bulan menghasilkan rekap sebagian bulan.
- Tautan **Riwayat dan ekspor CSV** menuju fitur ekspor transaksi yang sudah ada. Filter laporan dan filter ekspor diatur pada masing-masing halaman.

## Arti angka

- Penjualan bersih = jumlah `transaksi.total` dari nota berstatus `selesai`, setelah diskon. Subtotal sebelum diskon = penjualan bersih + potongan tersimpan. Ini bukan laba karena belum mengurangi harga pokok atau biaya operasional.
- Jumlah nota dihitung langsung dari tabel transaksi. Detail dihitung terpisah agar satu produk yang mengambil beberapa batch FIFO tidak menggandakan jumlah nota maupun omzet.
- Kuantitas barang dan jasa dijumlahkan terpisah; barang memakai satuan dasar pcs. `batch_id` kosong menandakan detail jasa sesuai kontrak kasir.
- Waktu penjualan mengikuti nota asli, termasuk nota susulan. Nota yang sudah void dikecualikan dari periode penjualan aslinya sesuai status ketika laporan dibuka. Karena itu laporan periode lampau dapat berubah setelah pencatatan susulan atau void.
- Mutasi masuk/keluar berasal dari perubahan positif/negatif dalam buku stok. Termasuk penerimaan, penjualan, void, opname, dan transfer yang sudah tercatat oleh mesin stok bersama.
- Mutasi mengikuti waktu pencatatan buku stok. Nota susulan dapat memperbarui penjualan tanggal lama tetapi mengurangi stok pada hari input. Angka mutasi bukan saldo awal/akhir atau rekonstruksi stok historis.
- Ringkasan stok meliputi seluruh rentang, sedangkan rinciannya 20 produk/cabang per halaman. Halaman di luar batas diarahkan ke halaman terakhir. Tidak ada pemotongan total berdasarkan halaman yang terlihat.

## Implementasi dan koordinasi

- Query penjualan, detail, ringkasan dan rincian mutasi dibaca dalam satu transaksi `RepeatableRead` agar memakai snapshot yang sama. Semua nilai filter diparameterkan.
- Agregat rupiah/kuantitas diserialkan sebagai integer, dijumlahkan dengan `BigInt`, lalu diformat tanpa kehilangan presisi. `Prisma.Decimal.toFixed(0)` mencegah notasi ilmiah pada angka sangat besar.
- Tidak ada perubahan schema, migration, dependensi, kontrak DS/AE, atau mesin mutasi stok pada tahap ini. Prasyarat migration nota susulan dari tahap sebelumnya tetap berlaku.
- Validator tanggal kalender yang sudah dipakai kasir dipindahkan ke `src/lib/skema-tanggal.ts`; perilakunya tetap sama. Komponen tabel menerima properti wrapper opsional untuk region gulir yang bernama dan dapat difokuskan, tanpa mengubah pemanggil lama.
- Tampilan memakai komponen tim dan pola tabel responsif dari **Modern Web Guidance**: caption, header semantik, kolom identitas, serta wrapper gulir dengan nama aksesibel.
- Impor data historis, halaman log aktivitas, transfer stok opsional, dan penetapan pemilik dashboard belum dikerjakan pada tahap ini.

## Verifikasi

- **258 tes lulus, tanpa skip**, termasuk integrasi MySQL. Lint, typecheck dan build produksi Turbopack lulus.
- Fixture laporan terisolasi dan di-rollback: nota multi-batch, jasa, diskon, void, batas tengah malam WIB, harian/bulanan, cabang, hasil kosong, serta pagination 23 produk/cabang dan ringkasan seluruh periode.
- Regresi angka `Prisma.Decimal` sebesar 10²¹ diuji gagal sebelum perbaikan serialisasi dan lulus sesudahnya.
- HTTP pada build produksi dan database browser sintetis: owner mendapat 200/no-store; hasil 2 nota, penjualan bersih Rp187.655, diskon Rp12.345; harian 2 baris menjadi bulanan 1 baris dengan total sama; filter cabang bekerja; tanggal terbalik mendapat 422; admin mendapat API 403 dan anonim 401.
- Halaman admin menampilkan akses ditolak tanpa data laporan. Sesuai keterbatasan proxy/PPR yang sudah didokumentasikan repo, status HTTP halaman pada `next start` dapat 200 walaupun akses ditolak; API tetap 403.
- Chrome: masuk sebagai owner sintetis, melihat rekap harian, mengubah form menjadi bulanan, serta mencocokkan kartu dan total tabel. Tampilan desktop dan viewport 380 px diperiksa; tabel dapat digeser horizontal tanpa melebarkan halaman.
- Review kode independen tidak menemukan masalah penting/kritis; temuan minor serialisasi Decimal sudah diperbaiki dan diberi tes regresi.
- Pengujian memakai database sementara, bukan database asli pengguna/tim. Perubahan belum merge ke `main` atau deploy ke server tim.
