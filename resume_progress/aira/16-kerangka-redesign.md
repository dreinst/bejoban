# 16. Redesign Kerangka: Halaman Masuk dan Pengaturan (Aira)

Branch: `fitur/kerangka-redesign` (dari `main` 41a9f0a, lalu digabung dengan `main` 0855ac8 setelah PR #14–#16 masuk; tidak bergantung pada PR #17–#20)
Tanggal: 17 Desember 2026
Izin: Andrew mengizinkan perubahan tampilan di area `auth` dan kerangka; logika sesi dan auth tidak diubah.

**Status:** selesai, PR #22 menunggu review Andrew.

---

## 1. Yang diubah

| Halaman | Perubahan |
|---|---|
| `/masuk` panel merek | Nuansa balap dan bengkel, minimalis: garis miring tipis `//` (memudar ke bawah), bendera finis kotak 10 px abu tua (`gray-800`) di tepi atas yang memudar ke kanan, ban mobil besar di kanan bawah (karet tebal r 60–98 dengan alur tapak, dinding ban, velg balap enam jari: jari lurus tebal hitam doff bergaris tepi abu sangat tua `gray-800` (bukan putih, permintaan Aira), tanpa garis tepi di pinggir velg, hub polos tanpa baut roda, bibir velg gelap bergaris oranye, hub gunmetal, tutup tengah berlogo "B", cakram rem berlubang) dengan cahaya oranye dan kaliper rem oranye yang diam di lapisan paling atas dan menempel ke garis oranye velg tanpa celah (ban berputar 60 detik per putaran, diam dengan `motion-reduce`). Judul "Kasir dan stok dua cabang, di satu layar." dengan "di satu layar." berwarna aksen; deskripsi "Penjualan dan stok Toko Utama Batu serta Cabang Karanglo tercatat bersama, langsung terbarui setiap ada transaksi."; papan pit tiga angka (2 cabang · Live · FIFO) di laptop, berjarak 48 px dari deskripsi. |
| `/masuk` kartu form | Kartu "tiket pit" putih (dipilih dari tiga varian: emblem roda, kokpit gelap, tiket): label oranye "Selamat datang" tanpa letter-spacing, judul "Masuk", lencana servis di kanan (kunci pas abu tua di lingkaran dan cincin polos abu muda). Belahan tiket berupa lubang setengah lingkaran yang tembus di kedua tepi (mask CSS); garis tepi dan bayangan kartu memakai `drop-shadow` sehingga ikut melengkung mengikuti lubang, plus garis sobekan putus-putus. Ikon orang dan gembok di isian (background-image, struktur `<Input>` tetap), panah di tombol Masuk, kaki abu berikon info untuk "Lupa kata sandi". Proporsi dibalik di laptop: panel gelap mengisi sisa lebar (sekitar 52%), area putih form 48% (maks 680 px); panel gelap berpadding lebih lega (96 px atas, 64 px samping di laptop kecil, 80 px mulai 1280); judul 30–38 px dengan "Kasir dan stok dua cabang," satu baris; posisi blok judul sedikit di atas tengah; ban di panel kiri 420 px di laptop, 208 px di HP; area terang menumpang di atas panel gelap seperti lembar kertas (di laptop hanya sudut kiri bawah membulat 32 px, atasnya lurus, dengan bayangan lembut; di HP sudut atas membulat). Sempat dicoba tepi sobek, gradasi, garis oranye, tepi miring, dan gabungan miring; Aira memilih lembar kertas supaya batas gelap-terang tidak keras. latar halaman memakai pola chevron `>>` lama sebagai pita di 40% bawah yang memudar ke atas (varian A dari tiga varian yang difoto), kartu muncul fade + geser (`tw-animate-css`, mati dengan `motion-reduce`). Di HP kartu tidak lagi menumpang ke kepala gelap. |
| `/pengaturan` | Varian B (dipilih dari dua varian: A panel daftar dua kolom, B kartu seragam). Kepala gelap `bg-sidebar` dengan garis miring dan bendera finis, judul "Pengaturan" dan garis oranye. Kartu seragam tiga kolom (dua di tablet, satu di HP): kotak ikon, label kelompok (Data master, Akun, Data dan pemantauan), judul, satu kalimat untuk owner, "Buka" dengan panah. Hover: garis tepi dan cincin abu muda, bayangan melayang, kotak ikon berubah oranye, panah bergeser; cincin fokus untuk keyboard. Pengguna menuju `/pengguna` (PR #21). Badge pemilik dan kode UC dihapus dari tampilan. |
| Sidebar HP | Bilah atas 56 px: teks "Bejo Ban · Kasir dan stok" di bawah logo disembunyikan (`Logo ringkas`) karena menempel ke tepi bawah. Laci menu dan desktop tetap. |

Komponen baru di folder `src/features/auth/hiasan-masuk/` (hanya SVG dan CSS, warna dari token; mask SVG memakai
`fill='black'` karena hanya bentuk):

| File | Isi |
|---|---|
| `pola.tsx` | `PolaChevron`, `GarisDiagonal`, `BenderaFinis` |
| `papan-pit.tsx` | `PapanPit` |
| `roda-ban.tsx` | `RodaBan`: tiga lapis, ban + cakram (berputar), velg (berputar), kaliper oranye (diam, paling atas) |
| `velg.tsx` | `LapisVelg`: velg balap enam jari hitam-oranye |
| `geometri.ts` | `SUDUT_PENUH`, `KELAS_PUTAR`, `urutanSampai`, `putarDiTengah` |

## 2. Keputusan

1. Teks kartu pengaturan ditulis di halaman pengaturan, bukan diambil dari `src/lib/area.ts`, karena `daftarArea`
   berisi deskripsi untuk tim (pemilik, use case) dan juga dipakai beranda dan README.
2. Tidak memakai komponen dari PR #16 (`InputGroup`, `Select`, `buttonVariants` untuk tautan); `main` sudah cukup.
3. Ikon `Tag`, `UsersRound`, `ChevronRight` dari `lucide-react` (sudah terpasang; nama dicek dari tipe di
   `node_modules/lucide-react`). Ikon lain dari `@/components/ikon`.
4. Revisi Aira: garis livery oranye dihapus, bendera finis dipindah ke atas dan diperbesar; lalu pola ditukar: chevron `>>` ke bagian terang, garis miring `//` ke panel gelap.
5. Velg: sempat bergaya Hyundai (diamond-cut, turbine) dan karbon seperti Carbon Revolution CR9; Aira memilih enam
   jari balap dari tiga varian berikutnya (mesh silang, enam jari, multi-spoke turbin). Hanya bentuknya yang ditiru, tanpa logo merek pihak lain; tutup tengah memakai "B" Bejo Ban.
   Kaliper oranye dipindah ke lapisan paling atas (permintaan Aira).
6. Hover kartu pengaturan tidak memakai `bg-selected` karena warnanya sama dengan latar halaman; diganti garis tepi abu muda dan perubahan warna ikon.
7. Kartu form masuk bergaya tiket pit dipilih dari tiga varian (emblem roda, kokpit gelap, tiket).
8. Ban berputar dan poin sidebar HP dikerjakan dengan bawaan rencana (Aira menyetujui rencana tanpa menolak keduanya).

## 3. File milik orang lain yang tersentuh (izin Andrew, hanya tampilan)

- `src/app/masuk/page.tsx`: tata letak dan hiasan; `Isi` (cek sesi, redirect, `FormMasuk`) tidak berubah.
- `src/app/(aplikasi)/pengaturan/page.tsx`: isi kartu; `<Dijaga jalur="/pengaturan">` tetap.
- `src/components/kerangka/sidebar.tsx`: prop `ringkas` di `Logo`.
- `src/features/auth/hiasan-masuk/` (folder baru di `auth`).
- `src/features/auth/form-masuk.tsx`: hanya tampilan (kepala kartu, lencana servis, belahan tiket, ikon isian, panah tombol, kaki kartu). `useActionState`,
  hitung mundur, `readOnly`/`disabled`, kotak pesan, dan field `ke` tidak berubah; diuji ulang (salah 1–4, terkunci, masuk).
- **Tidak disentuh:** `aksi.ts`, `batas-percobaan.ts`, `sesi.ts`, `token.ts`, `peran.ts`.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test` setelah digabung dengan `main` terbaru: 228 lulus, 0 gagal (tidak ada perubahan server).
- Chrome headless 1280 dan 360 px: foto sebelum/sesudah `/masuk` dan `/pengaturan` (owner); tanpa luapan horizontal.
  `/masuk` juga di 1024 dan 1440 px: judul satu baris muat tanpa luapan.
- Form masuk dengan username yang tidak ada: percobaan 1–4 "Username atau kata sandi salah, sisa 4…1", percobaan 5
  "Terlalu banyak percobaan masuk, coba lagi dalam 04:58", tombol nonaktif berhitung mundur. `?sesi=berakhir`
  menampilkan kotak info. Masuk sebagai owner dari 360 px → `/dashboard`. Diulang setelah merge `main` (`button.tsx`
  berubah di `main`): hasil sama.
- **Belum:** ponsel sungguhan, mode gelap, pengguna dengan `prefers-reduced-motion` (hanya kelas `motion-reduce`).

## 5. Selanjutnya

1. Tunggu review Andrew untuk PR #22; revisi di branch yang sama.
2. PR #21 Andrew sudah di-merge dan `main` digabung ke branch ini (18 Des 2026). Konflik di `pengaturan/page.tsx`
   selesai: kartu Pengguna menuju `/pengguna`, badge "Segera hadir" dihapus karena semua kartu sudah punya halaman.
   `sidebar.tsx` tergabung otomatis. Lint, typecheck, build lulus; `npm test` dengan MySQL uji 323 lulus, 0 gagal;
   `/pengaturan` → `/pengguna` dan sidebar → `/akun` diklik di 360 dan 1280 px.
3. Kalau arah "racing × bengkel" disetujui, gaya yang sama bisa dibawa ke bilah atas HP atau halaman kosong.
