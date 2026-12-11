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

Mengikuti rencana uji Aira (tahap 0 sampai 3, regresi). Ringkasan:

| Tahap | Cara | Hasil |
| --- | --- | --- |
| 0 Persiapan | `npm run lint`, `npm run typecheck` | lulus |
| 1 Unit | `tests/opname.test.ts`: `hitungSelisih` (3), `alokasiPengurangan` (8, termasuk 2/5/10 kurangi 8 → 2, 5, 1; sisa 0 dilewati; total 7 kurangi 10 → `GalatStok`; tanggal sama → id terkecil), `periksaBarisKirim` (2), skema Joi (5) | 18/18 lulus |
| 2 Server | `tests/opname-db.test.ts` ke MySQL: buat, 409 opname terbuka, muat semua/per kategori/satu, produk jasa dan nonaktif tidak ikut, produk tanpa stok = 0, selisih dihitung server, simpan/hapus saat SUBMITTED → 409 + status, kirim tanpa baris/tanpa alasan → 422, kembalikan, finalisasi minus FIFO dan plus batch penyesuaian (`tanggalMasuk` = waktu finalisasi), harga jual dari batch cabang sama dan harga beli dari batch terbaru mana pun, 422 tanpa acuan dan tanpa batch, stok negatif → 422 tanpa perubahan, dua finalisasi → satu 409, jejak (`finalizedAt`, `finalizedBy`, `stockBeforeAdjustment`, satu log), invarian, `evaluasiPeringatan` | 12/12 lulus |
| 3 API | HTTP ke server dev dengan `admin.batu.contoh`, `admin.karanglo.contoh`, owner (skrip sementara di luar repo): 401 `BELUM_MASUK`, KRG hanya melihat KRG (juga dengan `?cabangId=` BTU), owner POST → 403 `DITOLAK`, 201 `OP-BTU-…`, 409 + id terbuka, muat semua melaporkan jumlah, stok fisik negatif → 422 `baris.0.stokFisik`, kirim tanpa alasan → 422 daftar produk, admin finalisasi → 403 `DITOLAK`, kembalikan tanpa catatan → 422, finalisasi saat DRAFT → 409 dengan status; SSE `opname:dikirim` ke owner, `opname:diputuskan` FINALIZED ke BTU, KRG tidak menerima apa pun, `event: stok` untuk kedua produk | 20/20 lulus |
| Regresi | `npm test` penuh dengan `DATABASE_URL_UJI` | 223/223 lulus, 0 dilewati |
| Regresi | Query invarian (`stok_cabang.jumlah <> SUM(batch_stok.sisa)`, dan batch bersisa tanpa `stok_cabang`) setelah semua uji | 0 baris |
| Regresi | Query cabang dengan lebih dari satu opname DRAFT/SUBMITTED | 0 baris |

Lainnya:
- `npm run build` lulus.
- Tampilan di Chrome headless 360 px dan 1280 px untuk semua status dan dialog; tidak ada luapan horizontal. Teks < 14 px
  hanya di sidebar/kepala milik Andrew.

**Berbeda dari hasil yang diharapkan atau tertunda:**
1. *Simpan baris dengan `selisih` dari klien* → **422** (`baris.0.selisih` tidak dikenal). Disetujui Aira (7 Des 2026):
   tetap ditolak, tidak memakai `Joi.any().strip()`, demi konsistensi dengan endpoint lain (perilaku bawaan Joi) dan
   karena skema yang sama dipakai form lewat `joiResolver`, jadi bug klien cepat ketahuan. PRD 05 dan lembar uji sudah
   mengikuti.
2. *Nomor `…-0001`*: yang diuji formatnya (`OP-<kode cabang>-<yymmdd>-<4 digit>`). Angka 0001 hanya untuk opname pertama
   hari itu, sedangkan penghitung BTU hari ini sudah naik karena uji berulang.
3. *`stok:berubah`*: dikirim `jalankanMutasi` di `aksi.ts` (`server-only`, tidak bisa diimpor tes), jadi diuji lewat SSE
   di tahap 3, bukan di tes MySQL.
4. *Query invarian "tab Panduan"*: tab itu tidak ada di repo; dipakai query setara (di atas).
5. **Tertunda** (bukan gagal): cek tangan di ponsel sungguhan.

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

1. Tertunda: cek tangan di ponsel sungguhan (input angka, keyboard numerik).
2. Urutan PR: PR untuk peringatan-stok dan barang-masuk dibuka setelah #3 dan #4 di-merge; lalu harga-tinjauan,
   lalu #5 (stok-opname).
3. Bila perlu: toast owner saat `opname:dikirim` (butuh memasang komponen di `sidebar.tsx` Andrew).

## 7. Setelah merge #5 (8 Des 2026)

- Andrew (`8abb45b`): `ambilNomorBerikut` memakai `FOR UPDATE OF n` dan buat opname tidak lagi mengunci baris `cabang`
  (kunci eksklusif di sana bentrok dengan kunci baca FK saat insert `buku_stok`/`batch_stok`). Buat opname bergiliran
  lewat kunci baris `nomor_urut`.
- Branch `fitur/opname-cek-terbuka`: cek "masih ada opname terbuka" diubah dari `findFirst` (SELECT biasa) menjadi
  locking read `SELECT ... FOR UPDATE`. Dengan SELECT biasa, snapshot REPEATABLE READ yang sudah diambil sebelum kunci
  nomor membuat opname yang baru di-commit admin lain tidak terlihat, dan dua opname terbuka bisa lolos. Tes baru
  memaksa kondisi itu (snapshot diambil dulu, opname pertama di-commit, baru transaksi kedua membuat opname): merah di
  kode lama, hijau setelah diubah, 3 putaran berturut-turut. `npm test` 224/224.

