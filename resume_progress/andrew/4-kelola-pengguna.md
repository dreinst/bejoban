# 4. Kolom nama dan kelola pengguna (Andrew)

17 Desember 2026, branch `fitur/kelola-pengguna`

Berawal dari pertanyaan Aira di grup: opname, barang masuk, dan log menampilkan `admin.batu.contoh`,
bukan nama orang. Tabel `pengguna` sekarang punya kolom nama, dan owner bisa mengelola akun dari aplikasi.

## Skema

- Migration `20261217125640_pengguna_nama` menambah `pengguna.nama` VARCHAR(60) NULL. Data lama tetap sah.
- Seed mengisi nama fiktif untuk tiga akun uji (Bejo Santoso, Rina Wulandari, Dimas Pratama), hanya
  kalau namanya masih kosong.
- Sesudah menarik branch ini jalankan `npm run db:generate` lalu `npm run db:deploy` (atau `db:migrate`).

## Halaman

- `/pengguna`, khusus owner, dibuka dari kartu Pengguna di Pengaturan. Daftar akun dengan pencarian
  nama atau username dan saringan peran serta status. Tambah akun (nama, username, peran, cabang,
  sandi awal), ubah nama, peran, dan cabang, ganti sandi akun lain, nonaktifkan dan aktifkan lagi.
- `/akun`, semua peran, dibuka dari menu akun di bawah sidebar. Ganti sandi sendiri dengan sandi lama.
- API: `GET/POST /api/v1/pengguna`, `PATCH /api/v1/pengguna/:id`, `PUT /api/v1/pengguna/:id/sandi`,
  `PUT /api/v1/akun/sandi`.

## Aturan

- Username huruf kecil, angka, titik, garis bawah, atau minus, 3 sampai 40 karakter, unik tanpa peduli
  huruf besar. Tidak bisa diubah sesudah dibuat.
- Admin wajib punya cabang. Owner selalu tanpa cabang.
- Sandi minimal 8 karakter dan maksimal 72 byte (batas bcrypt). Form masuk tetap tanpa batas panjang.
- Owner tidak bisa menonaktifkan atau mengubah peran dirinya sendiri, dan owner aktif terakhir tidak bisa
  dinonaktifkan atau diturunkan. Baris owner dikunci (`FOR UPDATE`) supaya dua owner yang saling
  menonaktifkan bersamaan tidak sama-sama lolos.
- Owner mengatur ulang sandi akun lain tanpa sandi lama. Sandinya sendiri wajib lewat `/akun`.
- Salah sandi lama di `/akun` dibatasi 5 kali per 15 menit, memakai pembatas form masuk dengan kunci
  terpisah per akun.
- Akun nonaktif ditolak saat masuk. Sesi yang sedang terbuka berakhir di permintaan berikutnya karena
  `ambilSesi` membaca ulang akun dari database.
- Peran atau cabang yang diubah owner membuat sesi akun itu berakhir (`sesiMasihSesuai`), jadi pengguna
  masuk ulang dan proxy memakai token dengan peran baru.
- Semua perubahan tercatat di `log_aktivitas` (`pengguna_dibuat`, `pengguna_diubah`,
  `pengguna_dinonaktifkan`, `pengguna_diaktifkan`, `sandi_direset`, `sandi_diganti`) tanpa sandi atau hash.

## Nama tampil

`namaTampil(pengguna)` di `src/features/auth/peran.ts` memakai nama dan jatuh ke username. Fungsi lama
dengan nama yang sama (nama dari peran dan cabang) diganti nama jadi `labelPeran`.

Sudah memakai nama: sidebar, halaman 403, detail nota kasir, daftar dan detail barang masuk (lewat
`pencatat` di query), dan log aktivitas (nama dengan username di bawahnya).

Belum diubah karena berkasnya sedang dirombak Aira di PR terbuka, silakan diganti ke `namaTampil` di PR itu:

- Opname (PR #20): `opname/server/query.ts` pilih `nama` di `penginput` dan `finalisator`,
  `opname/tipe.ts`, dan `opname/komponen/layar-detail-opname.tsx` baris "Dibuat ..." dan "final ... oleh ...".
- Harga (PR #18): `harga/server/query-pengajuan.ts` (`pengaju`, `penyetuju`), `harga/tipe.ts`,
  `harga/komponen/kartu-pengajuan.tsx`, `layar-detail-pengajuan.tsx`, dan `baris-tinjauan.tsx`
  (`peninjau`, querynya di `harga/server/query-tinjauan.ts`).
- Field `pengaju` di event real-time `pengajuan:baru` masih username dan belum ditampilkan di UI mana pun.

## Tes

- `tests/pengguna.test.ts`: skema isian, cabang wajib, owner aktif terakhir, akun nonaktif ditolak,
  token dengan peran lama, sandi lama wajib, nama tampil.
- `tests/pengguna-db.test.ts` (butuh `DATABASE_URL_UJI`): username unik tanpa peduli huruf besar, cabang
  wajib saat owner diturunkan, owner aktif terakhir, ganti sandi sendiri, dan dua owner yang saling
  menonaktifkan bersamaan. Uji terakhir gagal kalau kunci baris owner dilepas.

## Belum dikerjakan

- Ganti sandi oleh owner belum memutus sesi akun itu yang sedang terbuka. Kalau akunnya dicurigai dipakai
  orang lain, nonaktifkan dulu. Memutus sesi saat sandi berubah butuh kolom versi sesi di `pengguna`.
- Hapus akun sengaja tidak ada. Akun yang tidak dipakai dinonaktifkan supaya riwayat transaksi dan log tetap utuh.
