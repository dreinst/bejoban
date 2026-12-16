# 9. Perbaikan Peringatan Stok dari Audit PR #11 (Aira)

Branch: `fitur/peringatan-perbaikan` (dari `main` `41a9f0a`)
Tanggal: 17 Desember 2026
Acuan: catatan audit Andrew setelah merge PR #11, lanjutan `8-peringatan-redesign.md`

**Status:** selesai, diuji otomatis dan manual oleh Aira.

---

## 1. Catatan Andrew dan perbaikannya

| # | Catatan | Perbaikan |
|---|---|---|
| 1 | Angka habis/menipis di kartu statistik dan lonceng tidak ikut berubah saat stok berubah | `useSegarkanPeringatanRealtime` menyegarkan `kunci.ringkasan` saat `stok:berubah`. `PemberitahuanPeringatan` (lonceng, aktif di semua halaman) ikut mendengar `stok:berubah` dan menyegarkan semua query peringatan. |
| 2 | Kartu riwayat selalu berbadge "Aman" | Ikon dan badge mengikuti `statusCabang(jumlah, batas)` dari `stok/status.ts`: "Stok aman", "Stok menipis", atau "Stok habis". |
| 3 | Filter `tingkat` masih dipakai di `status=ditutup` | Diabaikan di `syaratDaftar` untuk riwayat (bukan 422, karena UI tidak pernah mengirimnya). |
| 4 | Belum ada tes filter tingkat, urutan, `totalHabis`/`perCabang.habis` | `tests/peringatan-baca.test.ts` (murni: `syaratDaftar`, `susunRingkasan`) dan `tests/peringatan-baca-db.test.ts` (MySQL: urutan stok terkecil, tingkat, tingkat diabaikan di riwayat, ringkasan per cabang). |
| 5 | `tingkatDari()` dobel dengan `stok/status.ts` | Dihapus. `tingkat.tsx` (`IkonStatus`, `BarStok`, `AngkaStok`, `labelStatus`, `varianBadgeStatus`) memakai `statusCabang()` sebagai satu sumber dan kini punya gaya untuk status `aman`. |
| 6 | Mode gelap: merah angka sisa 0 kontras rendah | **Tidak dikerjakan**, token `globals.css` milik Andrew. |
| 7 | Hover tab tidak aktif hampir tidak terlihat | `tabs.tsx`: hover `bg-selected` (abu-abu muda, hanya untuk tab tidak aktif), tab aktif `bg-border-default` (abu-abu lebih tua). |
| 8 | Fokus popover lonceng lompat ke "Lihat semua" | `initialFocus` Popup Base UI diarahkan ke kepala popover (`tabIndex={-1}`). Penyebabnya: saat dibuka daftar masih dimuat, jadi elemen pertama yang bisa difokus adalah link paling bawah. |
| 9 | Catatan progres masih "belum di-commit" | `8-peringatan-redesign.md` diperbarui. |

## 2. Keputusan

1. Untuk bisa diuji, pembacaan daftar dan ringkasan dipindah ke `server/baca.ts` (tanpa `server-only`, menerima klien database, seperti `batas-tx.ts`). `server/query.ts` tetap menjadi pintu route handler dengan tanda tangan yang sama.
2. Tes database ringkasan memakai cabang uji sendiri, karena tes lain yang berjalan paralel ikut membuka dan menutup peringatan di cabang seed sehingga selisih total tidak pasti.
3. Dokumentasi: Base UI `Popover.Popup` `initialFocus` lewat Context7.

## 3. File milik orang lain yang tersentuh

Tidak ada yang diubah. `src/features/stok/status.ts` (Andrew) hanya diimpor.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 228 lulus, 0 gagal (tes database dilewati tanpa `DATABASE_URL_UJI`).
- Tes peringatan ke MySQL lokal (`DATABASE_URL_UJI` = `DATABASE_URL`): `peringatan-baca`, `peringatan-baca-db`, `peringatan-db`, `peringatan-batas-db`, 21 lulus, 0 gagal.
- Visual: tab aktif dan hover (hover disimulasikan) di `/harga`; popover lonceng di `/stok`; fokus awal popover jatuh di kepala ("Peringatan stok · 2 menipis").
- Seluruh tes database (`DATABASE_URL_UJI` diisi): 286 lulus. Blok `stok opname di MySQL` gagal karena `opname-db` dan
  `opname-besar-db` paralel membuat opname di cabang yang sama (masalah lama yang disebut Andrew); lulus bila dijalankan
  sendiri. Tes itu meninggalkan `OP-BTU-261217-0001` SUBMITTED di database lokal, sudah diselesaikan Aira.
- Uji manual oleh Aira (17 Des): angka statistik dan lonceng berubah tanpa reload saat stok berubah; riwayat
  AKI-0001 (stok 3, batas 10) tertutup setelah batas diturunkan lalu dikembalikan dan tidak lagi berbadge "Aman";
  `status=ditutup&tingkat=habis` tetap mengembalikan riwayat (tingkat diabaikan); hover tab dan fokus popover; HP 360 px.

## 5. Selanjutnya

1. PR ke `dreinst` sebagai PR lanjutan #11.
2. Lanjut redesign tampilan harga di `fitur/harga-redesign`.
