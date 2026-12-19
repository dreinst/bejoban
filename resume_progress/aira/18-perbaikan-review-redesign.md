# 18. Perbaikan Kecil dari Review Redesign (Aira)

Branch: `fitur/perbaikan-review-redesign` (dari `main` `3b1eac8`, setelah #17–#26 masuk)
Tanggal: 19 Desember 2026
Acuan: komentar Andrew di PR #17, #18, #19, #20, dan #22

**Status:** selesai, PR #27 (https://github.com/kimhan25/capstone-asah/pull/27) menunggu review Andrew. Tidak menyentuh skema, migration, `package.json`, API, atau aturan stok.

---

## 1. Yang diubah

| Review | Perubahan |
|---|---|
| #19, #20 | Toast naik ke atas bilah tombol bawah. Bilah ditandai `data-bilah-bawah`, jaraknya diatur di `toast.tsx`. Berlaku di opname, barang masuk, harga, dan batas minimum. |
| #17 | Bilah simpan batas menampilkan "Lihat N isian tidak valid". Klik memindah halaman (dan mengosongkan saringan bila perlu), lalu fokus ke isiannya. |
| #17 | Halaman batas kembali ke halaman terakhir yang masih ada bila data berkurang. Isian produk yang sudah hilang dari daftar tidak lagi mengunci tombol simpan. |
| #18 | `InputRupiah` memberi pesan saat minus diketik atau ditempel; pesan bertahan sampai kolom ditinggalkan. Tempelan "-5000" tidak mengubah nilai. |
| #18 | Tombol tinjauan memakai kata yang sama dengan statusnya: "Ditinjau" dan "Ditandai". Artinya (wajar, perlu dibahas) ada di judul dialog. |
| #18 | Rentang tanggal memakai "s.d."; tahun yang sama ditulis sekali supaya muat. Kolomnya di barang masuk dilebarkan (`md:w-72`). |
| #19 | Detail barang masuk menampilkan harga beli per satuan input, misalnya "Rp 1.200.000 per karton", bila isi satuan lebih dari 1. |
| #19 | Layar bergulir ke awal saat ringkasan barang masuk muncul. |
| #22 | Ikon kunci pas di halaman masuk memakai token `fg-label`, jadi terlihat di mode gelap. |

## 2. Catatan

`scrollIntoView` di Chrome terbaru mengembalikan nilai. Jangan menulis `useEffect(() => el.scrollIntoView())` tanpa kurung kurawal: React menganggap hasilnya fungsi pembersih dan halaman error saat komponen dilepas.

## 3. File milik orang lain yang tersentuh

`src/features/auth/form-masuk.tsx` (area Andrew): satu kelas warna ikon dan komentarnya.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- Tes: 375 lulus, 0 gagal, 0 dilewati (97 di antaranya di file yang memakai `asah_uji`). Lima tes baru.
- Uji klik Chrome headless pada hasil build, 360 dan 1280 px (opname juga 700 px), dengan database salinan sementara.
- **Belum diuji klik:** toast di halaman keputusan harga, dan data batas yang berkurang lewat realtime (hanya diuji lewat tes fungsi).

## 5. Selanjutnya

1. Catatan review #14 (lihat `17-produk-perbaikan-review.md` bagian 5).
2. Ganti tampilan username menjadi `namaTampil` di harga dan opname.
