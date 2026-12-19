# 12. Redesign Batas Minimum dan Saringan Peringatan (Aira)

Branch: `fitur/peringatan-batas-redesign` (dari `fitur/redesign-fondasi-produk` / PR #16, lalu digabung
`fitur/peringatan-perbaikan` / PR #14). Draft PR: ditinjau setelah #14 dan #16 di-merge.
Tanggal: 17 Desember 2026
Acuan: `5-peringatan-stok.md`, `9-peringatan-perbaikan.md`, `11-redesign-fondasi-produk.md`

**Status:** PR #17 siap ditinjau. `main` (berisi #14–#16) sudah digabung tanpa konflik; lint, typecheck, test, build, dan tes database (303 lulus, 0 gagal) dijalankan ulang 17 Des 2026.

---

## 1. Yang diubah

| Bagian | Perubahan |
|---|---|
| Saringan bersama (`produk/komponen/saringan-produk.tsx`) | `PilihSaringan` (Select shadcn) dan `KotakCari` (kotak cari berikon) diekspor; daftar produk memakai `KotakCari` yang sama. |
| `/peringatan` | Dropdown cabang memakai `PilihSaringan`, sama dengan dropdown kategori di `/produk`. Kotak cari memakai `KotakCari`. `cabangId` disimpan sebagai `number \| null`. |
| `/peringatan/batas` | Tombol "Lihat peringatan" oranye muda berikon. Kotak cari berikon dan dropdown "Semua kategori" seperti `/produk`. |
| Daftar batas (`komponen/daftar-batas.tsx`, menggantikan `baris-batas.tsx`) | Layar lebar: tabel Produk, stok tiap cabang ("stok saat ini"), Batas minimum di kolom paling kanan. HP: kartu dengan stok tiap cabang dan isian batas sebaris. Stok menipis berlatar kuning, habis berlatar merah muda, aman polos, ditambah teks tersembunyi untuk pembaca layar. Warnanya ikut batas yang sedang diketik (pratinjau sebelum simpan). Baris yang berubah disorot dan berbadge "Berubah". |
| Pembagian halaman | 50 produk per halaman di klien (`NavigasiHalaman`), dengan info "1–50 dari N produk". Isian tetap tersimpan saat pindah halaman. Saringan baru kembali ke halaman 1. |
| Kategori di `/peringatan/batas` (tambahan) | Pilihan diambil dari master kategori lewat `pilihanKategori` milik `/produk` (diekspor), hanya tipe barang. Kategori nonaktif di bawah dengan badge "Nonaktif". |
| Kartu peringatan (tambahan) | Tata letak ringkas: ikon status kecil sebaris dengan nama produk (tidak lagi satu kolom yang kosong di bawahnya), nama cabang sebaris dengan "Sisa x dari batas y", cabang lain satu baris per cabang, tombol "Catat barang masuk" rata kanan. Nama cabang ditulis di atas bar, untuk owner dan admin (prop `tampilkanCabang` dihapus). Kotak "Cabang lain" berisi stok tiap cabang dengan badge Aman/Menipis/Habis menurut batas cabang itu. Sebelumnya stok cabang lain berwarna hijau asal di atas 0, walau cabang itu juga menipis. Kartu riwayat menulis "Stok sekarang di <cabang>". |
| Data stok cabang lain (tambahan) | `StokCabangLainDto` ditambah `batas` (`server/baca.ts`, `server/query.ts`). Tanpa perubahan skema. |
| Popover lonceng (tambahan) | Pratinjau 4 peringatan paling gawat. Bila lebih, muncul "dan N peringatan lainnya", dan tombol bawah menjadi "Lihat semua peringatan (N)". |
| Gaya bersama | `komponen/gaya.ts`: `KELAS_TOMBOL_ORANYE_MUDA` untuk kedua tautan antarhalaman peringatan. |

## 2. Keputusan

1. Token `warning-fg` di Figma berwarna hitam (kuning hanya untuk latar), jadi stok menipis ditandai dengan latar
   `bg-warning-bg`, bukan teks kuning.
2. Kolom cabang dibaca dari data (urut `cabangId`), tidak ditulis tetap, supaya cabang baru otomatis ikut.
3. Pencarian batas tetap di klien tanpa penundaan: datanya sudah dimuat sekali, dan dengan 50 baris per halaman
   menyaring tiap ketikan murah.
4. Branch bertumpuk di atas #16 (Select dan `buttonVariants` bertema) dan #14 (kode peringatan terbaru), karena
   keduanya belum di-merge.

## 3. File milik orang lain yang tersentuh

Tidak ada. `src/features/stok/status.ts` (Andrew) hanya diimpor.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 228 lulus, 0 gagal (tes database dilewati tanpa `DATABASE_URL_UJI`).
- Tes peringatan, fondasi, dan produk ke MySQL lokal (berurutan): 81 lulus, 0 gagal.
- Waktu respons di server dev (rata-rata setelah permintaan pertama): `/peringatan` 88 ms, `/peringatan/batas` 64 ms,
  `GET /api/v1/peringatan/batas` 22–43 ms (507 produk).
- Waktu render satu ketikan di isian batas (Chrome headless, mode dev, median 12 ketikan): **21 ms** dengan 50 baris
  per halaman, dibanding **181 ms** bila semua 507 baris dirender seperti sebelumnya (maks 77 ms banding 275 ms).
- Tambahan: tes `stok cabang lain membawa jumlah dan batas cabang itu sendiri` di `peringatan-baca-db` (cabang uji kedua
  dengan batas berbeda). Setelah tambahan: lint, typecheck lulus; `npm test` 228 lulus; tes DB peringatan, fondasi,
  produk 82 lulus. Visual: dropdown kategori terbuka (badge Nonaktif), kartu owner 1280/360 px, kartu admin 360 px,
  popover lonceng (teks "dan N lainnya" dicek dengan pratinjau sementara 2, lalu dikembalikan ke 4).
- Visual: Chrome headless 1280 dan 360 px (owner), termasuk satu isian diubah (badge "Berubah", pratinjau warna,
  bilah simpan). Belum diuji: mode gelap.

### Uji P03 (17 Des, daftar uji Aira)

- Tes baru: `peringatan-batas-db` simpan massal 10 baris/3 berubah (P03-2-06); `peringatan-baca-db` riwayat > 30 hari
  (P03-2-11) dan `jumlah` mengikuti stok sekarang (P03-2-12).
- Seluruh tes dengan database, berurutan: 303 lulus, 0 gagal. Invarian stok dan peringatan aktif ganda: 0 baris.
- API (P03-3) lewat curl dengan token tiga akun; UI dan realtime (P03-4, P03-5) lewat dua Chrome headless (owner dan
  admin.karanglo). Realtime dipicu dengan mengubah batas VAR-001 (jalur event sama dengan stok turun), lalu
  dikembalikan. Data uji BAN-0182 dan VAR-001 dikembalikan ke batas awal.
- `npm run db:reset` dijalankan atas persetujuan Aira (Prisma 7 meminta persetujuan eksplisit untuk agen AI, dan
  tidak lagi menjalankan seed otomatis, jadi `npm run db:seed` dijalankan terpisah). Seed: 10 produk, sebagian besar
  stok di atas batas (P03-0-02 lulus). Setelah reset: tes database 303 lulus, invarian 0 baris, dan P03-4-04 (admin
  Toko Utama tanpa peringatan) menampilkan "Semua stok aman".
- Catatan seed: BAN-001 (KRG 4/5), BAN-004, dan BAN-005 (KRG) sudah di bawah batas, tetapi tidak ada peringatan aktif,
  karena seed menulis stok langsung tanpa `evaluasiPeringatan`. Peringatan baru muncul setelah ada perubahan stok
  atau batas untuk produk itu.
- Temuan dan perbaikan: tab Aktif/Riwayat di HP 35 → 45 px (`KELAS_DAFTAR_TAB`); angka lencana lonceng 12 → 14 px
  (lencana 20 → 24 px). Teks merek sidebar 10 px tetap (area Andrew).

### Reset database lokal

`npm run db:seed` hanya membuat data contoh (5 kategori, 10 produk). Produk Kasir Pintar dari `data-asli` dimuat
oleh skrip terpisah, dan di Prisma 7 `migrate reset` tidak lagi menjalankan seed. Urutan lengkapnya:

```bash
npm run db:reset
npm run db:seed
npx tsx prisma/impor-kasir-pintar.ts
```

Setelah itu tidak ada peringatan aktif walau beberapa stok sudah di bawah batas, karena seed dan impor tidak memanggil
`evaluasiPeringatan`. Peringatan muncul setelah ada perubahan stok atau batas produk itu.

## 5. Selanjutnya

1. Setelah #14 dan #16 di-merge: gabung `main` terbaru, jalankan ulang lint/typecheck/test, ubah Draft menjadi siap
   ditinjau.
2. `useNilaiTertunda` masih disalin di produk, barang masuk, dan peringatan; bisa dipindah ke `src/lib` terpisah.
