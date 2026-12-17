# 12. Redesign Batas Minimum dan Saringan Peringatan (Aira)

Branch: `fitur/peringatan-batas-redesign` (dari `fitur/redesign-fondasi-produk` / PR #16, lalu digabung
`fitur/peringatan-perbaikan` / PR #14). Draft PR: ditinjau setelah #14 dan #16 di-merge.
Tanggal: 17 Desember 2026
Acuan: `5-peringatan-stok.md`, `9-peringatan-perbaikan.md`, `11-redesign-fondasi-produk.md`

**Status:** selesai, Draft PR.

---

## 1. Yang diubah

| Bagian | Perubahan |
|---|---|
| Saringan bersama (`produk/komponen/saringan-produk.tsx`) | `PilihSaringan` (Select shadcn) dan `KotakCari` (kotak cari berikon) diekspor; daftar produk memakai `KotakCari` yang sama. |
| `/peringatan` | Dropdown cabang memakai `PilihSaringan`, sama dengan dropdown kategori di `/produk`. Kotak cari memakai `KotakCari`. `cabangId` disimpan sebagai `number \| null`. |
| `/peringatan/batas` | Tombol "Lihat peringatan" oranye muda berikon. Kotak cari berikon dan dropdown "Semua kategori" seperti `/produk`. |
| Daftar batas (`komponen/daftar-batas.tsx`, menggantikan `baris-batas.tsx`) | Layar lebar: tabel Produk, stok tiap cabang ("stok saat ini"), Batas minimum di kolom paling kanan. HP: kartu dengan stok tiap cabang dan isian batas sebaris. Stok menipis berlatar kuning, habis berlatar merah muda, aman polos, ditambah teks tersembunyi untuk pembaca layar. Warnanya ikut batas yang sedang diketik (pratinjau sebelum simpan). Baris yang berubah disorot dan berbadge "Berubah". |
| Pembagian halaman | 50 produk per halaman di klien (`NavigasiHalaman`), dengan info "1–50 dari N produk". Isian tetap tersimpan saat pindah halaman. Saringan baru kembali ke halaman 1. |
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
- Visual: Chrome headless 1280 dan 360 px (owner), termasuk satu isian diubah (badge "Berubah", pratinjau warna,
  bilah simpan). Belum diuji: membuka dropdown Select di browser, admin (halaman batas khusus owner), mode gelap.

## 5. Selanjutnya

1. Setelah #14 dan #16 di-merge: gabung `main` terbaru, jalankan ulang lint/typecheck/test, ubah Draft menjadi siap
   ditinjau.
2. `useNilaiTertunda` masih disalin di produk, barang masuk, dan peringatan; bisa dipindah ke `src/lib` terpisah.
