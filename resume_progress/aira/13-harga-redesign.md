# 13. Redesign Persetujuan Harga dan Tinjauan (Aira)

Branch: `fitur/harga-redesign` (dari `fitur/redesign-fondasi-produk` / PR #16, lalu digabung
`fitur/peringatan-perbaikan` / PR #14 dan `fitur/peringatan-batas-redesign` / PR #17). Rencananya dibuka sebagai Draft PR
yang ditinjau setelah #14, #16, dan #17 di-merge.
Tanggal: 17 Desember 2026
Acuan: `6-harga-tinjauan.md`, `12-peringatan-batas-redesign.md`

**Status:** PR #18 siap ditinjau setelah #17. `main` (berisi #14–#16) sudah digabung tanpa konflik; lint, typecheck, test, build, dan tes database (313 lulus, 0 gagal) dijalankan ulang 17 Des 2026.

---

## 1. Yang diubah

| Bagian | Perubahan |
|---|---|
| Kepala `/harga` | Owner: "Ubah harga batch" jadi aksi utama (oranye), "Tinjauan transaksi" oranye muda dengan angka belum ditinjau di bulatan oranye tua. Admin: "Ajukan harga" oranye. Ikon di kedua tombol. Di HP keduanya sama lebar dan labelnya dipendekkan ("Tinjauan", "Ubah harga"). |
| Tab status | Ikon dan angka berbentuk pil (oranye hanya untuk Menunggu). Di HP tab setinggi 44 px, ikon disembunyikan dan padding dirapatkan supaya ketiga tab muat di 360 px. |
| Saringan `/harga` | Kotak cari nama/kode produk (`KotakCari`, jeda 300 ms) dan, untuk owner, dropdown cabang (`PilihSaringan`). Keadaan kosong khusus saat saringan tidak cocok. |
| Kartu persetujuan | Nama produk, kode · ikon toko · cabang (badge hitam dihapus), chip selisih (+5,6% hijau naik, −3,5% kuning turun) di kanan, harga lama dicoret → harga baru, dan footer bergaris berisi tipe · pengaju · waktu dengan "Detail ›". Badge status dihapus karena tab sudah memisahkan status. Grid dua kolom mulai `lg`. Setujui/Tolak tetap hanya di detail (keputusan pengguna). |
| Detail `/harga/[id]` | Tautan kembali berupa teks berpanah "← Persetujuan harga" di atas judul, berbeda dari tombol aksi. Badge status di kanan judul. Kartu "Perubahan harga": dua kotak harga berdampingan (lama abu, baru oranye muda), chip selisih rupiah · persen, chip margin khusus owner, lalu daftar cabang/tanggal masuk/sisa/harga beli. Label tetap sebaris di HP. Kartu "Pengajuan": tipe, pengaju, waktu, alasan sebagai kutipan bergaris oranye, dan bagian "Keputusan owner" bila sudah diputuskan. Label harga mengikuti status (sekarang/diajukan, lama/baru, tetap/ditolak). |
| Tombol keputusan | Tolak (outline, ikon X) dan Setujui (oranye, ikon centang). Rata kanan di desktop; di HP menempel di bawah layar dan sama lebar. Dialog konfirmasi tidak berubah. |
| Form ajukan/ubah harga | Tautan kembali yang sama. Dua kartu: "Produk dan batch" dan "Harga baru". Radio batch lebih besar dengan hover, badge cabang outline. Pratinjau harga dalam kotak: lama dicoret → baru, chip selisih, margin lama → baru (owner). Kotak alasan berlatar putih seperti input lain. Tombol rata kanan, Batal di bawah di HP. |
| Tinjauan `/harga/tinjauan` | Tiga dropdown memakai `PilihSaringan` (Select shadcn), menggantikan NativeSelect. Dua input tanggal bawaan diganti satu pemilih rentang tanggal shadcn (Popover + Calendar, `react-day-picker` locale Indonesia, tanggal setelah hari ini dinonaktifkan, tombol X untuk menghapus). `Navigasi` buatan sendiri diganti `NavigasiHalaman`. Tombol kanan atas diganti tautan kembali. |
| Kartu tinjauan | Badge jenis berwarna dan berikon (`komponen/badge-jenis.tsx`): diskon oranye muda, void merah muda, nota susulan abu, transfer gelap. Tema tidak punya biru (token info netral). Nilai di kanan atas, ringkasan tebal, catatan sebagai kutipan, tombol "Perlu dibahas" (ikon bendera) dan "Wajar" (ikon centang) rata kanan di bawah garis. |
| Server | `FilterPengajuan.q` dan `skemaFilterPengajuan` menerima `q` (dipangkas, maksimal 60 karakter). `syaratDaftar` menyaring nama atau kode produk. Tanpa perubahan skema database. |
| Bersama | `src/lib/tunda.ts`: `useNilaiTertunda` dan `JEDA_CARI_MS`. `komponen/chip-selisih.tsx`: chip naik/turun/tetap dengan ikon dan teks tersembunyi. `komponen/pilih-rentang-tanggal.tsx`. `useRingkasanTinjauan({ aktif })` supaya halaman yang juga dibuka admin tidak memanggil API khusus owner. `teksSelisih` di `harga/komponen/label.ts` dihapus karena tidak dipakai lagi. |

### Tambahan: form ubah harga dan input rupiah global

| Bagian | Perubahan |
|---|---|
| `src/components/ui/input-rupiah.tsx` (baru, global) | `InputRupiah`: awalan "Rp", titik ribuan langsung saat mengetik (100000 → 100.000), nilai keluar tetap angka atau `undefined`. Kursor tetap di digit yang sama saat titik bertambah, Backspace tepat setelah titik menghapus digit sebelumnya, huruf ditolak tanpa memindahkan kursor, tempel "1.250.000" terbaca 1250000, maksimal 12 digit. Mendukung `label`, `bantuan`, `galat` seperti `Input`, dan dipakai lewat `Controller`. |
| `src/lib/rupiah.ts` | `pisahRibuan(n)` dan `bacaAngkaRupiah(teks)`, `DIGIT_RUPIAH_MAKS = 12`. Diuji di `tests/fondasi-aira.test.ts`. |
| Form ubah/ajukan harga | Laptop (`lg`): dua kolom, produk dan batch di kiri, harga baru + alasan + tombol di kanan yang menempel saat digulir. Isian harga memakai `InputRupiah` berhuruf besar. |
| Kartu batch | Tanggal masuk dan cabang di kiri; Harga jual (besar), Harga beli, dan Sisa berlabel di kanan sejak `sm`. Di HP sisa pindah ke baris tanggal supaya harga jual dan beli muat sebaris. |

Catatan: kelas `text-style-*` ada di `@layer components`, jadi varian seperti `sm:text-style-h2` tidak berlaku.
`sm:text-style-h2` di detail harga diganti `sm:text-lg`. `KepalaHalaman` (`md:text-style-display`) kemungkinan
kena hal yang sama, belum diubah.

### Perbaikan dari uji P04

| Temuan | Perbaikan |
|---|---|
| P04-4-05/07: pratinjau selisih dan margin di form ajukan tidak pernah muncul, dan kartu batch terpilih tidak disorot (bug sejak catatan 6). `setValueAs` React Hook Form hanya berlaku untuk input teks, jadi `batchId` dari radio tetap string dan `cariBatch` tidak menemukan batch. Pengiriman tetap jalan karena Joi mengubah string ke angka. | Nilai `useWatch` `batchId` dan `hargaBaru` dinormalkan dengan `keAngka`. |
| P04-3-03: admin yang meminta `cabangId` cabang lain mendapat 200 (dialihkan diam-diam ke cabangnya, data tidak bocor). PRD 00: harus 403. | `cabangYangDilihat` memanggil `pastikanCabang` bila admin menyebut `cabangId`; berlaku untuk `/api/v1/batch` dan `/api/v1/harga/pengajuan`. |
| P04-1-05: `bulatSatuDesimal` membulatkan setengah ke arah plus, jadi margin −14,25 menjadi −14,2 (positif 14,25 menjadi 14,3). | Pembulatan setengah menjauhi nol; −0 dikembalikan sebagai 0. |
| P04-6-03: tombol Batal/Setujui di dialog 40 px. | `h-11` di dialog keputusan dan dialog tinjauan. |
| P04-6-04: nama hari di kalender 12,8 px. | `[&_.rdp-weekday]:text-sm` di pemakaian Calendar (komponen `ui/calendar` tidak diubah). |

## 2. Keputusan

1. Setujui/Tolak hanya di halaman detail, supaya owner selalu melihat margin sebelum memutuskan (keputusan Aira).
2. Tanggal memakai komponen Calendar shadcn yang sudah ada di repo (`react-day-picker` 10.0.2 sudah terpasang), jadi
   tidak ada dependensi baru. Satu klik berarti satu hari itu (`sampai` = `dari`), bukan "sejak tanggal itu".
3. Harga turun diberi latar kuning (bukan merah) karena turun belum tentu salah, hanya mengecilkan margin.
4. Margin tetap hanya untuk owner (aturan bisnis 4); server sudah tidak mengirimnya ke admin, dan UI tidak menampilkan
   chip margin untuk admin.

## 3. File milik orang lain yang tersentuh

Tidak ada. Semua di `src/features/harga`, fondasi Aira (`src/lib/tunda.ts` baru, `src/lib/rupiah.ts`,
`src/components/ui/input-rupiah.tsx` baru), dan tes harga/fondasi.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 234 lulus, 0 gagal.
- Seluruh tes dengan `DATABASE_URL_UJI` = database lokal, berurutan: 313 lulus, 0 gagal.
- Input rupiah di browser (ketikan nyata lewat CDP): ketik, sisip di tengah, Backspace di titik, huruf, kosong, tempel;
  kirim form admin dengan "915.000" → server menyimpan `hargaBaru` 915000 (pengajuan #44). Kartu batch tanpa tumpang
  tindih di 360 dan 768 px.
- Tes baru: filter `q`; P04-1-04 (harga beli/jual 0 tanpa NaN), P04-1-05 (pembulatan batas, negatif, −0), P04-1-06
  (0, −5, 1500,5 ditolak di `hargaBaru`), P04-1-07 (4 dan 501 karakter di `alasan`), P04-1-09/10 (field `status`/`tipe`);
  DB: P04-2-09, 2-11 (restock produk tanpa harga acuan), 2-13 (jejak dan tepat satu log), 2-16, 2-17.

### Daftar uji P04 (65 baris)

- Bagian 0, 1, 2: lewat tes unit dan DB di atas; sisanya sudah tercakup tes lama (2-01 s.d. 2-08, 2-10, 2-12, 2-15,
  2-18). P04-2-14 lewat `/api/v1/batch`: VAR-001 berlaku, OLI-001 Toko Utama menunggu, OLI-001 Karanglo ditolak.
- Bagian 3 (API, curl tiga akun): 12/12 lulus setelah perbaikan 3-03.
- Bagian 4 (UI, CDP): 12/12 lulus setelah perbaikan pratinjau. P04-4-10: tombol Setujui/Tolak disembunyikan (bukan
  dinonaktifkan) dan tampil "hanya bisa dibaca". P04-4-12: "Nota void" tampil; nomor nota sudah berupa tautan ke
  `/kasir/transaksi/[id]` karena halaman kasir Susanta sudah ada (daftar uji masih menyebut teks biasa).
- Bagian 5 (realtime, dua browser): toast pengajuan baru 64 ms; layar admin berubah 1,1 dtk setelah disetujui dan 0,6 dtk
  setelah ditolak (harga batch tetap); lencana menu 4 → 5; diskon Rp50.000 lewat API kasir memunculkan "Perlu ditinjau"
  dalam 39 ms dan kartu 1 → 2.
- Bagian 6 (360 px): tab 326/326 px tinggi 45, tombol dan dialog 44 px, combobox dan input 40 px, dialog muat di layar,
  tidak ada teks di bawah 14 px di 8 tampilan.
- Bagian 7: lint, typecheck, test lulus; invarian stok 0 baris; pengajuan menunggu ganda 0 baris.
- API `q` lewat curl: owner `q=oli` → 2 (BTU, KRG); `q=BAN-001&cabangId=2` → 1 (KRG); `q=zzz` → 0; admin.batu
  `q=BAN-001` → hanya Toko Utama.
- Tangkapan layar owner dan admin di 1280 dan 360 px untuk `/harga`, pencarian, `/harga/8` (menunggu), `/harga/12`
  (disetujui), form ajukan, dan tinjauan. Tab di 360 px: 326/326 px (tidak terpotong). Admin tidak melihat margin.
- Pemilih tanggal dengan klik mouse sungguhan (CDP): 10–16 Des → 0 kartu, hapus → 3 kartu, satu klik 17 Des → label
  "17 Des 2026" dan 3 kartu.
- Belum diuji: realtime di halaman baru (hook realtime tidak diubah), pembaca layar sungguhan.

Data contoh di database lokal: pengajuan 8–13 dan pengajuan uji P04 (sampai #33), tinjauan 11–13 tanpa nota, transaksi
`TRX-KRG-261217-0001` (BAN-002 Karanglo, diskon Rp50.000, sudah di-void) beserta tinjauan diskon dan void-nya. Harga
beberapa batch BAN-002 berubah karena uji persetujuan.

## 5. Selanjutnya

1. Commit dan buka Draft PR setelah Aira setuju; tandai bergantung pada #14, #16, #17.
2. Pakai `InputRupiah` di isian uang lain (barang masuk harga beli/jual, form produk harga acuan) di PR terpisah.
3. Setelah #16 dan #17 di-merge: ganti empat salinan lokal `useNilaiTertunda` (barang-masuk ×2, peringatan, produk)
   dengan `@/lib/tunda`.
