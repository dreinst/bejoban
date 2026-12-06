# 6. Persetujuan Harga Batch dan Tinjauan Owner (Aira)

Branch: `fitur/harga-tinjauan` (dibuat dari `fitur/barang-masuk`, karena PR #3 dan #4 belum di-merge)
Tanggal: 7 Desember 2026
Acuan: `docs/prd/04-harga-dan-tinjauan.md`

**Status:** PRD 04 selesai. Logika server, API, dan alur realtime diuji lewat tes database, HTTP, dan SSE ke server
dev. Tampilan belum dicek visual di peramban (lihat bagian 6).

---

## 1. Yang dibuat

**Server (`src/features/harga/server/`)**
- `pengajuan-tx.ts`: `ajukanHargaTx` dan `putuskanPengajuanTx`, tanpa `server-only` supaya bisa dites ke MySQL.
  - Ajukan: kunci baris batch (`FOR UPDATE`), cek cabang admin (403), sisa 0 (422), harga sama (422), pengajuan
    menunggu (409). Owner: langsung `disetujui` oleh dirinya sendiri dan harga batch berubah.
  - Putuskan: `updateMany({ id, status: "menunggu" })`, `count 0` → 409 "Pengajuan sudah diputuskan".
    Disetujui: hanya batch itu yang berubah; restock juga mengubah `hargaAcuan` dan menambah `riwayat_harga`.
  - Log aktivitas ditulis di dalam transaksi yang sama.
- `tinjauan.ts`: `catatUntukDitinjau(tx, input)` (kontrak untuk Susanta; duplikat `jenis` + transaksi/transfer
  diabaikan tanpa error, termasuk balapan lewat indeks unik) dan `tandaiTinjauanTx`.
- `harga-batch.ts`: `statusHargaBatch(batchId)` (kontrak untuk kasir) dan `statusHargaBanyakBatch`, dipindah dari
  `produk/server/query-detail.ts`. Tipe `StatusHargaBatch` sekarang didefinisikan di `harga/tipe.ts`.
- `query-pengajuan.ts`, `query-tinjauan.ts`, `aksi.ts`, `rute-keputusan.ts` (setujui/tolak memakai satu pembuat
  handler; body boleh kosong).
- `hitung.ts`: selisih Rp dan %, margin % = (jual − beli) ÷ jual × 100, satu desimal.

**API**: 10 endpoint PRD di `/api/v1/harga/...` ditambah `GET /api/v1/batch?produkId=`.

**Halaman**
- `/harga`: tab Menunggu, Disetujui, Ditolak dengan angka per tab; kartu menuju detail.
- `/harga/ajukan`: produk (combobox dari barang masuk), batch (radio, batch yang menunggu dinonaktifkan), harga baru
  dengan pratinjau selisih (margin hanya untuk owner), alasan. `?produkId=` mengisi produk lebih dulu.
- `/harga/[id]`: perbandingan harga, margin lama → baru (owner), sisa stok, alasan, catatan keputusan; Setujui/Tolak
  dengan `AlertDialog` dan catatan opsional. Yang sudah diputuskan hanya-baca.
- `/harga/tinjauan`: saringan status, jenis, cabang, tanggal; Ditinjau/Ditandai dengan catatan; label "Nota void".
- `PemberitahuanHarga`: toast owner untuk `pengajuan:baru` dan `tinjauan:baru`, toast admin untuk
  `pengajuan:diputuskan`; owner memanggil `router.refresh()` supaya lencana menu ikut berubah.

## 2. Keputusan dan perbedaan dari PRD

1. **Menu admin mendapat "Pengajuan harga"** (`/harga`, tanpa lencana). PRD menyuruh admin mengajukan di sana, tetapi
   menu admin Andrew belum memuatnya. Disetujui Aira.
2. **`/harga/ajukan` untuk admin dan owner**, tombol owner "Simpan, langsung berlaku" (PRD Bagian A aturan 1).
3. **Lencana pengajuan owner** tetap dihitung `layout.tsx` Andrew; disegarkan dengan `router.refresh()` dari toast,
   bukan memindahkan hitungannya ke klien. Akibatnya event pengajuan me-refresh server component halaman owner.
4. **`GET /api/v1/harga/pengajuan/ringkasan` juga untuk admin** (angka cabangnya saja) dan mengembalikan `perStatus`
   untuk badge tab, supaya tidak perlu tiga request.
5. **Target event persis tabel PRD 00 bagian 9**: `pengajuan:baru` → owner; `pengajuan:diputuskan` → pengaju,
   cabang, owner; `harga:berubah` → cabang, owner.
6. **Toast keputusan untuk admin** tampil untuk semua admin di cabang pengaju, karena isi event (`{ id, status,
   hargaBaru }`) tidak memuat id pengaju dan klien tidak tahu `uid`-nya. Saat ini satu cabang hanya punya satu admin.
7. **Nomor transaksi di tinjauan berupa teks**, belum tautan: `// TODO(Susanta)` sampai halaman transaksi ada.
8. **Ringkasan tinjauan lebih dari 200 karakter dilempar 422**, bukan dipotong, karena itu kesalahan pemanggil.
9. **Peran owner/admin di `PemberitahuanHarga`** ditentukan dari ada tidaknya lencana pengajuan di menu (hanya menu
   owner yang punya), supaya `layout.tsx` tidak perlu mengirim prop baru.

## 3. File milik orang lain yang tersentuh

Kabari Andrew di PR (satu daftar):
- `src/features/auth/peran.ts`: `/harga/tinjauan` (owner) didaftarkan sebelum `/harga`; menu admin mendapat
  "Pengajuan harga".
- `src/components/kerangka/sidebar.tsx`: memasang `<PemberitahuanHarga>` di samping `PemberitahuanPeringatan`.
- `tests/hak-akses.test.ts`: daftar label menu admin yang diharapkan ditambah "Pengajuan harga".

Untuk Susanta: `catatUntukDitinjau` dan `statusHargaBatch` sudah tersedia (lihat bagian 1).

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test` dengan `DATABASE_URL_UJI` ke MySQL lokal: **192/192 lulus**, termasuk `tests/harga.test.ts` (unit)
  dan `tests/harga-db.test.ts` (11 kasus MySQL).
- HTTP ke server dev (20 cek): 401/403/404/409/422/400 sesuai, admin tidak melihat margin dan tidak melihat cabang
  lain, setujui tanpa body 200, tolak setelah disetujui 409.
- Halaman: `/harga`, `/harga/ajukan`, `/harga/[id]`, `/harga/tinjauan` 200 untuk owner; admin 403 di
  `/harga/tinjauan`; menu admin memuat "Pengajuan harga".
- SSE: owner menerima `pengajuan:baru`, `harga:berubah`, `pengajuan:diputuskan`; admin BTU menerima
  `harga:berubah` dan `pengajuan:diputuskan`; admin KRG tidak menerima apa pun. Empat aksi plus jeda selesai < 2 dtk.
- Data uji dibersihkan (harga batch dikembalikan, pengajuan dan log uji dihapus).

## 5. Kriteria selesai PRD 04

- [x] Setujui satu dan tolak yang lain; hanya batch itu berubah; ditolak harga lama tetap (tes DB, SSE < 5 dtk).
- [x] Setujui di dua tab → satu berhasil, satu 409 (tes DB bersamaan).
- [x] Harga turun untuk batch lama sisa 4 disetujui → batch lain tidak berubah.
- [x] Batch menunggu → 409; sisa 0 → 422.
- [x] Admin: harga beli tampil, respons tanpa field margin.
- [x] `catatUntukDitinjau` simulasi diskon Rp50.000 → tercatat, ditandai ditinjau, transaksi tidak berubah.
- [x] Unit test selisih dan margin (900.000 / 1.050.000 → 14,3).
- [ ] Kriteria umum `00` bagian 13: cek visual 360 px dan desktop belum dilakukan.

## 6. Selanjutnya

1. Cek tampilan di peramban (360 px dan desktop): empat halaman harga, dialog keputusan, toast owner dan admin.
2. Setelah PR #3 dan #4 di-merge: urutan PR peringatan-stok → barang-masuk → harga-tinjauan.
3. Tautan ke transaksi di `/harga/tinjauan` setelah modul kasir Susanta ada.
4. Berikutnya: PRD 05 stok opname di `fitur/stok-opname`.

## 7. Tambahan 7 Desember 2026: teks minimal 14 px

Permintaan Aira untuk keterbacaan. Cakupan yang dipilih: infrastruktur bersama saja (token dan `src/components/ui`),
bukan file halaman milik Andrew.

- `src/app/globals.css`: `text-style-body-s`, `label-kolom`, `label-tombol-s`, `caption`, `caption-strong` menjadi
  14 px / 20 px (spasi huruf caption-strong 2 px → 1 px). **Menyimpang dari token Figma**: kabari Andrew di PR dan
  pemegang Figma tim (serta mentor bila termasuk penilaian) supaya desainnya ikut diperbarui.
- `src/components/ui/*`: semua `text-xs` → `text-sm`; badge 11 px → 14 px; kotak kbd dan angka menu shadcn
  h-5 → h-6 supaya muat.
- `lonceng-peringatan.tsx`: angka lencana 11 px → 14 px (kotak h-6).

Masih di bawah 14 px di file Andrew (sengaja tidak diubah, untuk Andrew):
- `src/components/kerangka/sidebar.tsx` baris 26 (10 px), 57 (11 px, lencana pengajuan), 93 (13 px), 98 (12 px)
- `src/components/kerangka/indikator-koneksi.tsx` baris 13 (12 px)
- `src/app/masuk/page.tsx` baris 29 (10 px), 41 (12 px); `src/features/auth/form-masuk.tsx` baris 28, 125 (12 px)
- `src/features/stok/layar-stok.tsx` baris 193 (13 px), 274, 321 (12 px); `drawer-rincian.tsx` baris 115, 117
  (12 px), 156, 193 (11 px)
- `src/features/forecasting/layar-forecasting.tsx` baris 154 (13 px), 241, 277, 361–378 (12 px), 254, 414 (11 px);
  `grafik.tsx` baris 144 (12 px)

Uji: lint, typecheck, 192/192 tes lulus. `npm run build` dan cek visual belum dijalankan karena server dev sedang
berjalan dan perlu dijalankan ulang dulu (lihat catatan muat ulang berulang).
