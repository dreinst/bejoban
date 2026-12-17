# 15. Redesign Stok Opname (Aira)

Branch: `fitur/opname-redesign` (dibuat dari `fitur/barang-masuk-redesign`, PR #19, karena #14, #16–#19 belum di-merge)
Tanggal: 17 Desember 2026
Acuan: `docs/prd/05-stok-opname.md` (perilaku tidak berubah; hanya tampilan)

**Status:** PR #20 siap ditinjau setelah #17–#19. `main` (berisi #14–#16) sudah digabung tanpa konflik; lint, typecheck, test, build, dan tes database (324 lulus, 0 gagal) dijalankan ulang 17 Des 2026.

---

## 1. Yang diubah

| Halaman | Perubahan |
|---|---|
| Daftar `/opname` | Saringan memakai `PilihSaringan` (status; cabang untuk owner, API sudah mendukung `cabangId`). Tabel di laptop (Nomor, Dibuat, Cabang, Status, Produk, Berselisih; seluruh baris bisa diklik), kartu di HP. Badge status berikon. Admin dengan opname terbuka melihat kotak oranye muda "OP-… masih berupa draf / menunggu owner" + tombol Lanjutkan; tombol "Opname baru" hanya tampil bila tidak ada yang terbuka. |
| Kepala detail | Tautan kembali berpanah "Stok opname", nomor + badge status sejajar, kartu info (cabang, dibuat oleh, dikirim, difinalisasi oleh). Catatan owner berwarna kuning berikon. |
| Draf (admin) | "Tambah produk": semua kontrol 44 px; kategori memakai Select shadcn; "Muat" dan "Muat semua produk cabang" berikon; muat semua lewat `AlertDialog` konfirmasi. Kartu kemajuan (produk, berselisih, belum beralasan, belum disimpan). Kotak cari + saringan "Semua / Berselisih / Belum beralasan", 50 baris per halaman di klien. Tabel shadcn (margin dan border seragam dengan halaman lain); alasan memakai Select shadcn dan pilihan terpilih tampil sebagai badge berwarna (Rusak merah, Hilang kuning, Salah catat abu); baris tanpa selisih cukup "–". Bilah bawah menempel: ringkasan, Simpan draf, Kirim ke owner. HP: Sistem · input Fisik besar · Selisih sejajar, alasan dan keterangan hanya muncul bila ada selisih, tombol hapus 44 px di kepala kartu. |
| Menunggu owner | Ringkasan: statistik (estimasi berwarna), per alasan dengan badge. Tabel baris shadcn, bawaan saringan "Berselisih". Owner: bilah aksi menempel (Kembalikan, Finalisasi); dialog Kembalikan dengan contoh dan penghitung karakter. Admin: keterangan "Menunggu owner" di atas. |
| Final | Kolom "Sebelum koreksi" tidak pecah; "Batch yang berubah" berupa tabel di laptop dan kartu di HP. |

Komponen baru: `badge-opname.tsx` (`BadgeAlasan`, `BadgeStatus`, `TeksSelisih`), `kepala-opname.tsx`,
`daftar-opname.tsx`, `alat-baris.tsx` (`useSaringBaris`, `AlatBaris`, `NavigasiBaris`). `label.ts` mendapat `KELAS_ALASAN`.
`hooks.ts`: `useDaftarOpname(filter, aktif)` dan `useOpnameTerbuka(aktif)` supaya owner tidak memanggil query opname terbuka.
`page.tsx` `/opname` mengirim `cabangUntukSesi` (dari area barang masuk) untuk saringan cabang.

## 2. Keputusan

1. Saringan bawaan halaman hanya-baca = "Berselisih" bila ada baris berselisih (disetujui Aira).
2. "Muat semua produk cabang" dikonfirmasi lewat dialog (disetujui Aira).
3. Di saringan "Belum beralasan", baris langsung hilang setelah alasannya dipilih (memang tujuan saringannya).
4. **Pembuat opname di daftar** (disetujui Aira): `penginput` dipindah dari `pilihDetail` ke `pilihRingkas` di
   `server/query.ts`, jadi `OpnameRingkasDto` membawa `penginput { id, username }` (detail tetap sama). Tanpa
   perubahan skema. Yang tampil `username` karena tabel `pengguna` belum punya kolom nama.
5. **Nama asli pengguna diserahkan ke Andrew** (area `auth`, UC-12): usulan kolom `nama` di `pengguna` bersama
   fitur kelola pengguna. Setelah ada, cukup mengganti `username` di `daftar-opname.tsx` dan `kepala-opname.tsx`.

## 3. File milik orang lain yang tersentuh

- `README.md` (dokumen bersama): paragraf "Tes database" ditambah cara membuat `asah_uji`, perintah menjalankan tes,
  dan pengingat `migrate deploy` setelah migration baru. Sebutkan di "Perlu perhatian @dreinst" supaya Andrew dan
  Susanta tahu.

Kode: semua di area Aira (`src/features/opname`, termasuk `server/query.ts` dan `tipe.ts`, dan
`src/app/(aplikasi)/opname/page.tsx`).

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test` tanpa database: 240 lulus. Dengan database uji, berurutan: **324 lulus, 0 gagal, 0 dilewati**
  (termasuk 13 tes `opname-db` dan tes opname besar 1500 produk).

**Database uji terpisah** (17 Des 2026, diminta Aira): `asah_uji` di container `asah-mysql` yang sama
(`utf8mb4_unicode_ci`, hak akses user `asah`), `prisma migrate deploy` + `prisma db seed`, lalu `.env` diberi
`DATABASE_URL_UJI=…/asah_uji`. Cara menjalankan (DATABASE_URL ikut diarahkan ke uji supaya tidak ada modul yang menulis ke
`asah`):

```bash
set -a && . ./.env && set +a && export DATABASE_URL="$DATABASE_URL_UJI" && \
  node --import tsx --test --test-concurrency=1 tests/*.test.ts
```

Setelah ada migration baru: `DATABASE_URL=<url asah_uji> npx prisma migrate deploy`. `.env.example` belum memuat
`DATABASE_URL_UJI` (berkas konfigurasi; usulkan ke Andrew bila perlu).
- Chrome headless 1280 dan 360 px (owner, admin.batu): daftar, draf, menunggu owner, final; Select alasan terbuka dan
  memilih "Hilang" (badge tampil di pemicu), dialog muat semua (dibatalkan), dialog kembalikan.
- **Belum:** cek di ponsel sungguhan.

### Daftar uji P05 (67 baris)

| Bagian | Hasil | Cara |
|---|---|---|
| 0 Persiapan | lulus | lint, typecheck |
| 1 Unit (12) | 12/12 | `tests/opname.test.ts` (18 tes; 1-06 lewat tes "tanggal sama → id terkecil, batch sisa 0 dilewati", 1-10 lewat baris selisih 0 di tes `periksaBarisKirim`) |
| 2 Server (19) | 19/19 | HTTP ke server dev + query baca (lihat bawah), dan `tests/opname-db.test.ts` ke `asah_uji` |
| 3 API (11) | 11/11 | HTTP dengan owner, admin.batu, admin.karanglo, tanpa sesi |
| 4 UI (12) | 12/12 | Chrome headless, klik dan ketikan nyata |
| 5 Realtime (4) | 4/4 | tiga sesi Chrome bersamaan |
| 6 Ponsel 360 px (4) | 4/4 | ukur DOM: tanpa luapan horizontal, tombol 44 px, tidak ada teks < 14 px |
| 7 Regresi (4) | 3 lulus, 1 menunggu | 7-01 lint, typecheck, `npm test` 324/324 dengan tes DB; 7-04 saat PR dibuat |

Tahap 2 lewat API (opname `OP-BTU-261217-0032` dan `-0033`, `OP-KRG-261217-0001`):
- 2-01 `OP-BTU-261217-0033` DRAFT (nomor 0001 hanya untuk opname pertama hari itu; penghitung BTU sudah naik).
- 2-02 409 + `opnameId`. 2-03 muat semua: 500 baris = 500 produk barang aktif, 0 baris bukan barang aktif, 0 baris
  `stokSistem` ≠ `stok_cabang`. 2-04 satu produk lalu kategori Aki: 14 ditambah, 1 dilewati.
- 2-06 `selisih` dari klien → 422 `baris.0.selisih`. 2-07 simpan dan hapus saat SUBMITTED → 409 `{status}`.
- 2-08 422 dua produk tanpa alasan. 2-09 422 tanpa baris. 2-10 SUBMITTED + `opname:dikirim` ke owner.
- 2-11 DRAFT, `catatanOwner` terisi, `opname:diputuskan` ke KRG saja (BTU tidak menerima).
- 2-12 BAN-002: sistem 18, fisik 16 (hilang), 1 terjual lewat kasir sebelum finalisasi → sebelum koreksi 17, stok 15;
  batch tertua #2 (12 → 11 karena jual → 9); `buku_stok` tipe `opname`, `refId` OP-BTU-261217-0033.
- 2-13 BAN-0004: sistem 7, fisik 10 → batch #10497 `sumber=opname`, 3 pcs, `tanggalMasuk` = `finalizedAt`, harga jual =
  harga acuan; stok 10.
- 2-15 lewat UI (4-11): BAN-0003 fisik 0 lalu 1 terjual → 422 dengan daftar produk; status tetap SUBMITTED (bisa
  dikembalikan), stok BAN-002 tetap 17 di /produk.
- 2-16 dua finalisasi bersamaan → 200 dan 409. 2-17 FINALIZED, `finalizedAt`/`finalizedBy`, 0 baris tanpa
  `stockBeforeAdjustment`, 1 log finalisasi.
- 7-02 invarian 0 baris (dua query), 7-03 opname terbuka ganda 0 baris.

**Lewat tes MySQL** (`asah_uji`, lihat bawah): 2-05 (`kirim tanpa baris → 422; muat semua → … produk tanpa stok di
cabang = 0`), 2-14 (dua tes harga acuan), 2-18 (`peringatan:baru` saat stok 7 ≤ batas 8, invarian), 2-19 (`snapshot
lama tidak meloloskan opname kedua`), serta versi otomatis 2-12, 2-15, 2-16.

Hasil UI/realtime: 4-04 hapus 1 → 499, muat kategori Aki → 500, muat semua lewat dialog → tetap 500. 4-07 tiga baris
disorot, status tetap Draf. **4-02 berbeda dari lembar uji**: tombol "Opname baru" tidak nonaktif tetapi disembunyikan,
diganti kotak oranye muda berketerangan + Lanjutkan (keputusan redesign; Aira akan mengubah lembar uji). 4-03 admin.karanglo dengan respons daftar
dicegat (KRG sudah punya opname): "Belum ada opname" dan tombol Opname baru tampil. Realtime: daftar owner Draf → Menunggu owner 408 ms,
admin melihat catatan owner 460 ms, admin melihat Final 628 ms, stok BAN-002 di /produk 17 → 15 dalam 722 ms.

Data lokal dari uji: `OP-BTU-261217-0033` final (BAN-002 15, BAN-0004 10, AKI-0001 dihapus lalu dimuat lagi),
2 transaksi kasir BTU (BAN-002 dan BAN-0003 masing-masing 1 pcs), `OP-KRG-261217-0001` dikembalikan lalu dikirim lagi
(status Menunggu owner), lalu dikembalikan lagi ke draf untuk cek tampilan HP (status Draf).

Perbaikan setelah uji: input stok fisik di kartu HP memakai `text-style-h1` (24 px; `text-style-h3` di proyek ini
hanya 16 px), angka Sistem dan Selisih `text-style-h2` (18 px).

Data lokal untuk foto: `OP-BTU-261217-0031` (final, stok 3 produk Aki Toko Utama berubah), `OP-KRG-261217-0001`
(menunggu owner), `OP-BTU-261217-0032` (draf, Ban dalam).

## 5. Selanjutnya

1. Jalankan daftar uji P05 setelah lembarnya dikirim.
2. Draft PR #20 sudah dibuat; setelah #14, #16–#19 di-merge, gabungkan `main` lalu ubah jadi siap ditinjau.
3. Usulan kolom `nama` di `pengguna` sudah ditulis di bagian "Perlu perhatian" PR #20 (lihat keputusan 5).

## 6. Pesan untuk Andrew (dikirim lewat deskripsi PR #20)

Usulan kolom `nama` di `pengguna` (keputusan 5). Teks yang akan dikirim Aira:

> Andrew, aku mau usul satu hal untuk area `auth` (UC-12 pengguna). Tabel `pengguna` sekarang cuma punya `username`,
> jadi di opname, barang masuk, dan log yang tampil "admin.batu.contoh", bukan nama orangnya. Bisa nggak ditambah
> kolom `nama` (misalnya `VARCHAR(60)`, boleh kosong dulu) bareng fitur kelola pengguna (tambah akun, ganti sandi,
> nonaktifkan)? Kalau sudah ada, aku tinggal ganti `username` jadi `nama ?? username` di halaman opname. Ini menyentuh
> skema dan migration, jadi sepenuhnya keputusanmu. Untuk sementara aku tampilkan username dulu di daftar opname (PR
> redesign opname, tanpa ubah skema).
