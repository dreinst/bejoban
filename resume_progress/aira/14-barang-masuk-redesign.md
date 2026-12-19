# 14. Redesign Barang Masuk (Aira)

Branch: `fitur/barang-masuk-redesign` (dibuat dari `fitur/harga-redesign`, PR #18, karena memakai `InputRupiah`)
Tanggal: 17 Desember 2026
Acuan: `docs/prd/02-barang-masuk.md` (perilaku tidak berubah; hanya tampilan)

**Status:** PR #19 siap ditinjau setelah #17 dan #18. `main` (berisi #14–#16) sudah digabung tanpa konflik; lint, typecheck, test, build, dan tes database (324 lulus, 0 gagal) dijalankan ulang 17 Des 2026.

---

## 1. Yang diubah

| Halaman | Perubahan |
|---|---|
| Daftar `/barang-masuk` | Kotak cari pemasok berikon (`KotakCari`), satu pemilih rentang tanggal (Popover + Calendar), Select cabang shadcn untuk owner (tampil juga di HP), `NavigasiHalaman`. Kolom "Baris" menjadi "Produk"; angka memakai pemisah ribuan (2.741). Badge jenis pemasok lembut: distributor oranye muda berikon truk, rekanan abu berikon jabat tangan. Seluruh baris tabel bisa diklik. Kartu HP: nomor + cabang berikon toko, pemasok, lalu tanggal dan "491 produk · 2.160 pcs". |
| Form `/barang-masuk/baru` | Bagian "Dokumen" berjudul (3 kolom di laptop). Cabang, jenis pemasok, dan satuan memakai Select shadcn (`KolomPilih`). Tanggal pesan memakai date picker; "Diterima" memakai date picker + isian jam (kosong = sekarang). Harga beli dan harga jual memakai `InputRupiah` (880000 → 880.000). Kartu barang bernomor, tombol hapus 44 px, kaki kartu berisi label harga dan "3 pcs · subtotal beli Rp 2.295.000". Bilah bawah menempel: jumlah barang, total pcs, total beli, Batal, Periksa ringkasan. |
| Ringkasan | Cabang, pemasok, dan badge jenis di kepala; tiap barang berlabel Jumlah / Beli per pcs / Jual batch / Subtotal; kotak total beli; tombol "Kembali ubah" berpanah dan "Simpan" bercentang. Kunci daftar memakai indeks juga (produk yang sama boleh dua baris). |
| Detail `/barang-masuk/[id]` | Tautan kembali berpanah (seperti harga), badge cabang di kepala. Kartu info: pemasok + badge, tanggal pesan, diterima, pencatat, lalu Produk / Total pcs / Total beli. Tabel: nama produk tidak pecah, kolom Jumlah ("2 lusin = 24 pcs" bila bukan pcs), Beli per pcs, Jual batch (+ "diajukan …"), Status, Sisa. HP: kartu per barang. Dokumen di atas 10 baris mendapat kotak cari kode/nama; 50 baris per halaman di klien (stok awal 491 baris). |

Komponen baru/pindah:
- `src/components/ui/pilih-tanggal.tsx` (global): `PilihTanggal` (satu tanggal, bisa dikosongkan, batas hari ini) dan
  `PilihRentangTanggal` (dipindah dari `src/features/harga/komponen/pilih-rentang-tanggal.tsx`; impor di tinjauan diganti).
- `src/features/barang-masuk/komponen/kolom-pilih.tsx`: Select berlabel dengan pesan galat, dipakai lewat `Controller`.
- `src/features/barang-masuk/komponen/tabel-detail-barang-masuk.tsx`: tabel dan kartu detail (dipecah supaya file < 300 baris).
- `info-baris.ts`: `subtotalBeli` (jumlah × harga beli per satuan).
- `pilih-produk.tsx` dan `layar-barang-masuk.tsx` memakai `useNilaiTertunda` dari `@/lib/tunda` (dua salinan lokal dihapus).

### Perbaikan dari uji P02

| Kode | Masalah | Perbaikan |
|---|---|---|
| P02-4-10 | Klik Simpan dua kali cepat membuat **dua dokumen** (bug lama). `isPending` baru berubah setelah render ulang, dan setelah sukses tombol aktif lagi sebelum pindah halaman. | Penanda `useRef` di `simpanSekarang`; dilepas hanya bila gagal. Diuji dengan jaringan diperlambat 2 dtk: tombol "Menyimpan…" nonaktif, 1 dokumen. |
| P02-1-04/05 | `hitungBaris` menerima jumlah 0/negatif/pecahan dan isi 0 (harga per pcs `Infinity`). | Melempar `RangeError` untuk jumlah, isi, dan harga beli yang bukan bulat positif. Jalur normal tetap dijaga Joi. |
| P02-4-02 | Daftar tidak punya saringan produk, padahal API mendukung `produkId` (bug lama). | Combobox "Semua produk" (memakai `PilihProduk`, prop baru `labelKosong`) dengan tombol hapus. |
| P02-4-06 | "= 24 pcs" baru muncul setelah harga beli diisi. | `infoBaris` menghitung jumlah pcs terpisah dari harga. |
| P02-4-12 | Isi satuan saat diterima tidak tertulis di detail. | "2 karton (isi 12) = 24 pcs". |
| P02-6-03 | Saat papan ketik terbuka (tinggi 420 px) daftar combobox terpotong layar. | `CommandList` dibatasi `--available-height` positioner Base UI (dibaca dari dokumentasi dan tipe di `node_modules/@base-ui/react`). |
| P02-6-02 | Tautan nama produk di kartu detail HP 40 px. | `min-h-11`. |

Temuan data (bukan kode): `prisma/seed-contoh-andrew.ts` membuat `BM-CONTOH-001/002` dengan baris detail dua cabang
(5 Toko Utama + 5 Karanglo), melanggar "satu dokumen satu cabang". Akibatnya daftar admin Karanglo ikut memuat kedua
dokumen itu (berlabel Toko Utama), sedangkan detailnya 404. Lewat aplikasi kondisi ini tidak bisa terjadi (P02-3-09 403).
Seed milik Andrew tidak diubah; perlu dikabari.

## 2. Keputusan

1. **Cabang owner dicek di form.** Skema membolehkan `cabangId` kosong (admin memakai cabang sesi), jadi owner yang lupa
   memilih cabang baru ditolak server setelah ringkasan. Form selalu mengisi cabang untuk admin, sehingga cabang kosong
   di form pasti owner: resolver form menambah "Cabang wajib dipilih" bersama galat lain. Skema server tidak diubah.
2. **Jam diterima** terisi jam sekarang saat tanggal dipilih; isian jam nonaktif selama tanggal kosong. Nilai yang dikirim
   tetap `YYYY-MM-DDTHH:mm` seperti `datetime-local` sebelumnya, jadi validasi server sama.
3. Bantuan "= N pcs" dan "Rp X per pcs" hanya tampil bila satuannya bukan pcs (untuk pcs isinya sama dengan yang diketik).

## 3. File milik orang lain yang tersentuh

Tidak ada. Semua di area Aira (`barang-masuk`, `harga/komponen/layar-tinjauan.tsx` untuk impor) dan
`src/components/ui/pilih-tanggal.tsx` (baru, bukan hasil `shadcn add`).

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus (exit 0).
- `npm test`: 240 lulus. Semua tes dengan `DATABASE_URL_UJI`, berurutan: 324 lulus.
- Tes baru: `tests/barang-masuk.test.ts` (P02-1-03/04/05/14/15/17) dan `tests/barang-masuk-db.test.ts` (P02-2-01/02/08
  di cabang kedua, 2-10 satuan nonaktif, 2-11 produk nonaktif, 2-12 baris ke-3 gagal → nomor, batch, stok utuh).

### Daftar uji P02 (69 baris)

| Bagian | Hasil | Cara |
|---|---|---|
| 0 Persiapan | lulus | lint, typecheck |
| 1 Unit (18) | 18/18 | `tests/barang-masuk.test.ts` |
| 2 Server (16) | 16/16 | tes DB; 2-14 lewat tes event `peringatan:ditutup`; 2-15 lewat API (3-09); 2-16 query: invarian 0 baris, setiap dokumen aplikasi tepat 1 log (2 dokumen impor Kasir Pintar memakai aksi `stok_awal_diimpor`, sesuai skrip impor) |
| 3 API (11) | 11/11 | HTTP ke server dev (owner, admin.batu, admin.karanglo). 3-02 lulus untuk dokumen aplikasi; dua dokumen seed campuran ikut tampil (lihat temuan data). 3-10 → 404 |
| 4 UI (12) | 12/12 | Chrome headless, klik dan ketikan nyata. 4-03 dengan respons API dicegat (daftar kosong) |
| 5 Realtime (4) | 4/4 | stok di /produk berubah 232 ms setelah respons; toast pengajuan 136 ms; kartu peringatan AKS-0020 hilang 472 ms; offline 10 dtk lalu online → daftar segar 169 ms |
| 6 Ponsel 360 px (4) | 4/4 | tanpa scroll horizontal; target sentuh ≥ 44 px (bingkai input 44, elemen input di dalamnya 40); tidak ada teks < 14 px; combobox muat di layar 420 px |
| 7 Regresi (3) | 3/3 | invarian stok 0 baris, nomor ganda 0 baris |

Data lokal dari uji: dokumen uji `BM-BTU-261217-0030/31`, `BM-KRG-261217-0004` s.d. `-0015`, beberapa pengajuan harga
menunggu (BAN-001, BAN-002, OLI-001), dan harga acuan BAN-003 berubah ke 1.055.000 (P02-3-05 sebagai owner).

## 5. Selanjutnya

1. Commit dan Draft PR (#19) setelah disetujui Aira; bergantung pada #14, #16, #17, #18.
2. `InputRupiah` masih bisa dipakai di form produk (harga acuan) di PR terpisah.
3. Salinan lokal `useNilaiTertunda` di peringatan dan produk diganti `@/lib/tunda` setelah #16 dan #17 di-merge.
