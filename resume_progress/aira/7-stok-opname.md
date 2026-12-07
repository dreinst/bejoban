# 7. Stok Opname (Aira)

Branch: `fitur/stok-opname` (dibuat dari `fitur/harga-tinjauan`, karena PR sebelumnya belum di-merge)
Tanggal: 7 Desember 2026
Acuan: `docs/prd/05-stok-opname.md`

**Status:** PRD 05 selesai: logika server, 9 endpoint, halaman `/opname` dan `/opname/[id]`, realtime. Diuji lewat
unit test, tes MySQL, HTTP, SSE, `npm run build`, dan cek tampilan di Chrome headless (360 px dan 1280 px).

---

## 1. Yang dibuat

**Server (`src/features/opname/server/`)**, semua `*-tx.ts` tanpa `server-only` supaya bisa dites ke MySQL:
- `koreksi.ts`: fungsi murni `hitungSelisih`, `alokasiPengurangan` (membungkus `pecahFifo` Andrew, bukan logika FIFO
  baru), `periksaBarisKirim`.
- `opname-dasar.ts`: kunci baris opname (`FOR UPDATE`), cek cabang (403) dan status (409 + `detail.status`), log,
  event `opname:diputuskan`.
- `draf-tx.ts`: buat (baris cabang dikunci dulu, opname terbuka → 409 + `detail.opnameId`), muat produk, simpan baris,
  hapus baris.
- `status-tx.ts`: kirim (tanpa baris atau ada selisih tanpa alasan → 422 per produk) dan kembalikan.
- `finalisasi-tx.ts`: `updateMany` SUBMITTED → FINALIZED (0 → 409), kunci semua `stok_cabang` sekaligus urut
  `produk_id`, stok akhir negatif → 422 dan seluruh transaksi batal, isi `stockBeforeAdjustment`, minus lewat
  `kurangiStokFifo(tipe "opname")`, plus lewat `tambahStokPenyesuaian`, lalu `evaluasiPeringatan`.
- `query.ts`: daftar, detail dengan ringkasan (unit dan estimasi nilai per alasan) dan batch yang berubah (dari
  `buku_stok` `refId` = nomor opname).
- `aksi.ts`: finalisasi lewat `jalankanMutasi` (siaran `stok:berubah`); aksi lain `db.$transaction`.

**API**: 9 endpoint PRD di `/api/v1/opname/...`.

**Halaman**
- `/opname`: kartu opname (nomor, cabang, tanggal, status, jumlah berselisih), saringan status. Admin: "Opname baru"
  nonaktif bila masih ada yang terbuka, tombol "Lanjutkan <nomor>".
- `/opname/[id]`:
  - DRAFT (admin): tambah satu produk / per kategori / semua, isian stok fisik, selisih berwarna, alasan dan
    keterangan aktif bila selisih ≠ 0, baris tanpa alasan disorot, Simpan draf, Kirim, catatan owner bila dikembalikan.
  - SUBMITTED: ringkasan, tabel hanya-baca; owner Kembalikan (catatan ≥ 5) dan Finalisasi (`AlertDialog`, daftar
    produk bila 422).
  - FINALIZED: stok sebelum koreksi, selisih, stok akhir, batch yang berubah.
  - Ponsel: tiap baris jadi kartu dengan input angka besar.

## 2. Keputusan dan perbedaan dari PRD

Disetujui Aira (7 Des 2026):
1. **`tambahStokPenyesuaian` baru di `mutasi.ts`** untuk selisih plus. Fungsi lama tidak diubah.
2. **`alokasiPengurangan` membungkus `pecahFifo`**.
3. **Harga jual batch penyesuaian**: `hargaAcuan`, atau harga jual batch terbaru **di cabang yang sama**; tidak ada
   keduanya → 422 "isi harga acuan produk dulu". Harga beli: batch terbaru di cabang mana pun, atau 0 (sesuai PRD).
4. **`stokSistem` diambil saat baris ditambah**, diambil ulang hanya bila `stokFisik` baris itu diubah.
5. **`opname:diputuskan` juga dikirim saat dikembalikan** (status DRAFT).
6. **Tanpa `catatan` admin di `POST /opname`**: tabel `stok_opname` tidak punya kolomnya. Body dengan `catatan` → 422.
7. **Stok fisik awal = stok sistem** saat produk dimuat, karena `stok_fisik` wajib terisi. Risiko: baris yang belum
   dihitung terlihat cocok.

Diputuskan saat mengerjakan (perlu dicek Aira):
8. **`skemaMuatProduk` menerima `produkId`** sebagai pilihan ketiga (xor dengan `semua`/`kategoriId`) untuk
   "tambah satu per satu" (aturan admin 3), supaya baris baru juga mendapat stok sistem dari server.
9. **Baris tanpa selisih** disimpan tanpa alasan dan keterangan (dibersihkan server).
10. **Baris stok baru dari selisih plus** dibuat dengan `siapkanBarisStok` barang masuk (diekspor), jadi batas minimum
    mengikuti cabang lain seperti barang masuk.
11. **Estimasi nilai** bertanda (minus = kerugian) dan dihitung saat dibuka; untuk opname final memakai batch saat ini.
12. **`opname:diputuskan` hanya ke `cabang:<id>`** sesuai tabel PRD 00. Tab owner lain tidak ikut segar sampai
    dimuat ulang.
13. **"Opname baru" nonaktif** dihitung dari satu baris teratas daftar (opname terbuka pasti yang terbaru).

## 3. File milik orang lain yang tersentuh

Kabari Andrew di PR:
- `src/features/stok/mutasi.ts`: **hanya menambah** `TambahPenyesuaian` dan `tambahStokPenyesuaian` di akhir file.
  `tambahStokBatch` dan `kurangiStokFifo` tidak berubah. Kunci, cek invarian, dan pola buku_stok sama dengan
  `tambahStokBatch`; Andrew boleh menggabungkan bagian yang sama bila mau.

File area Aira yang ikut berubah: `src/lib/api.ts` (`bacaJsonOpsional`, dipindah dari `harga/server/rute-keputusan.ts`),
`src/lib/api-klien.ts` (metode `DELETE`), `produk/komponen/keadaan.tsx` (`NavigasiHalaman`, dipindah dari
`layar-harga.tsx`), `barang-masuk/server/simpan-tx.ts` (`siapkanBarisStok` diekspor).

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test` dengan `DATABASE_URL_UJI` ke MySQL lokal: **213/213 lulus**, termasuk `tests/opname.test.ts`
  (10 unit) dan `tests/opname-db.test.ts` (10 kasus MySQL).
- HTTP ke server dev (28 cek, skrip sementara di luar repo): 401/403/404/409/422 sesuai, admin cabang lain 403,
  catatan kembalikan < 5 → 422, finalisasi kedua 409, ringkasan estimasi benar, halaman 200 untuk owner dan admin.
- SSE: owner menerima `opname:dikirim`; admin BTU menerima `opname:diputuskan` (DRAFT, FINALIZED); admin KRG tidak
  menerima apa pun.
- Data uji dibersihkan (produk, kategori, opname, batch, buku stok, log).
- `npm run build`: lulus, `/opname` dan `/opname/[id]` ter-prerender sebagian.
- Tampilan (Chrome headless lewat CDP, skrip sementara di luar repo): daftar, draf, galat 422 kirim, terkirim
  (owner dan admin), dialog kembalikan dan finalisasi, final; di 360 px dan 1280 px. Tidak ada luapan horizontal di
  360 px. Teks < 14 px hanya di sidebar/kepala milik Andrew (sudah dicatat di `6-harga-tinjauan.md`).

## 5. Kriteria selesai PRD 05

- [x] Kirim dengan selisih tanpa alasan → 422 berisi daftar produk.
- [x] Sistem 10, fisik 8, 1 terjual → stok akhir 7, batch tertua berkurang 2, `buku_stok` tipe opname.
- [x] Sistem 10, fisik 13 → batch penyesuaian 3 pcs `sumber = opname`, dijual paling akhir; stok 13.
- [x] Finalisasi yang membuat stok negatif → 422, tetap SUBMITTED, stok tidak berubah.
- [x] Opname kedua di cabang dengan opname terbuka → 409.
- [x] Finalisasi dua kali bersamaan → satu berhasil, satu 409.
- [x] Invarian `stok = SUM(sisa)` tetap benar dan peringatan dievaluasi (peringatan terbuka saat stok 7 ≤ batas 8).
- [x] Unit test tiga fungsi murni lulus.
- [x] Kriteria umum `00` bagian 13: build dan cek tampilan di peramban.

## 6. Selanjutnya

1. Cek tangan di ponsel sungguhan (input angka, keyboard numerik).
2. Urutan PR: peringatan-stok → barang-masuk → harga-tinjauan → stok-opname.
3. Bila perlu: toast owner saat `opname:dikirim` (butuh memasang komponen di `sidebar.tsx` Andrew).
