# 10. Tes Database Dijalankan Berurutan (Aira)

Branch: `fitur/tes-db-berurutan` (dari `main` `41a9f0a`)
Tanggal: 17 Desember 2026

**Status:** selesai, menunggu review Andrew (mengubah `package.json`).

## Masalah

Dengan `DATABASE_URL_UJI` diisi, `npm test` menjalankan semua file tes bersamaan. Beberapa tes database menulis ke
baris `stok_cabang`/`batch_stok` cabang seed yang sama, sehingga MySQL kadang menolak salah satunya
("write conflict or a deadlock"). Tes yang gagal berganti-ganti: tiga putaran paralel gagal di `stok opname di MySQL`,
lalu `stok opname` dan `mesin stok`, lalu `mesin stok`. Ini masalah lama yang juga disebut Andrew.

## Perubahan

`package.json`: skrip `test` ditambah `--test-concurrency=1`, jadi file tes dijalankan satu per satu.

## Hasil uji

| Keadaan | Paralel (lama) | Berurutan (baru) |
|---|---|---|
| Dengan database, 3 putaran | 294–298 dari 299 lulus, gagal berganti-ganti | 299 dari 299 lulus di ketiga putaran (sekitar 19–26 detik) |
| Tanpa database | 11,5 detik | 13,1 detik |

## Catatan

- Opname terbuka `OP-BTU-261217-0001` yang sempat membuat tes opname berhenti di awal ternyata dibuat manual lewat
  aplikasi (bukan sisa tes), dan sudah difinalisasi Aira. Pemeriksaan "selesaikan dulu sebelum tes" memang disengaja.
- Alternatif lain (setiap tes memakai cabang uji sendiri) tidak dipilih karena butuh mengubah tes milik Andrew juga.
