# 11. Uji Ulang Fondasi dan Redesign Produk/Kategori (Aira)

Branch: `fitur/redesign-fondasi-produk` (dari `main` `41a9f0a`)
Tanggal: 17 Desember 2026
Acuan: `1-fondasi.md`, `2-produk-satuan.md`

**Status:** selesai, PR ke `main` (reviewer `dreinst`). Dicek visual di Chrome headless (1280 px dan 360 px, owner dan admin).

---

## 1. Uji ulang fase 1 (sebelum perubahan)

| Cek | Hasil |
|---|---|
| `npm run lint`, `npm run typecheck` | lulus |
| `npm test` dengan `DATABASE_URL_UJI` = database lokal | 290/290 lulus, 0 dilewati |
| `prisma migrate status` | 4 migration, skema sesuai database |

Dari tangkapan layar ditemukan tiga masalah:

1. **Detail produk menampilkan "Pilih kategori"** walau produknya berkategori. `<select>` native diisi nilai form
   sebelum pilihan kategori selesai dimuat, sehingga nilainya hilang.
2. **Tabel kategori terpotong di 360 px**: kolom Status dan tombol Ubah keluar layar.
3. **Tautan bergaya tombol `outline` tanpa bingkai** di seluruh aplikasi. `buttonVariants()` yang dipanggil langsung
   (untuk `<Link>`) tidak menggabungkan kelas lewat `cn`, sehingga `border-transparent` bawaan menang atas
   `border-border-strong`. Tombol `<Button>` biasa tidak kena karena sudah memakai `cn`.

## 2. Yang diubah

| Bagian | Perubahan |
|---|---|
| Tema (`components/ui/button.tsx`) | `buttonVariants` kini membungkus hasil cva dengan `cn` (pola tailwind-merge dari dokumentasi CVA lewat Context7). API dan tipe tetap. Memperbaiki semua tautan bergaya tombol di 22 file tanpa menyentuh file itu. |
| Detail produk | Form ubah baru dipasang setelah daftar kategori termuat (memuat/galat tampil di tab). Kepala halaman: badge Aktif/Nonaktif dan ringkasan stok per cabang (produk barang). |
| Daftar produk | Baris dua tingkat: nama, lalu kode, kategori, merek, ukuran. Badge stok sebaris dengan angkanya. Saringan pindah ke `saringan-produk.tsx`: di HP hanya kotak cari dan tombol "Saring (n)" yang membuka pilihan; chip "Hanya stok menipis" bercentang dan berlatar `bg-selected` saat aktif. |
| Label stok (`sel-stok.tsx`) | `LencanaStok` baru: **Habis** (merah) untuk stok 0, Menipis mengikuti server. Dipakai daftar dan detail. |
| Kategori | Kotak cari (di klien, kategori sedikit). Tabel di layar lebar, kartu di HP (`daftar-kategori.tsx`). Tombol Ubah `outline` berikon, tipe ditulis "Barang"/"Jasa". Keadaan "tidak ditemukan" terpisah dari "belum ada". |
| Form tambah produk | Dikelompokkan: "Identitas produk" dan "Harga dan stok", tombol aksi dipisah garis. |
| `src/lib/akses.ts` | `cabangAksi` tanpa `!`: admin tanpa cabang ditolak 403, tidak lagi diteruskan sebagai null. |
| `src/lib/api.ts` | `keGalatApi` tanpa `as` (dipecah: `apakahGalatUnik`, `dariGalatModul`). `ambilHalaman` memakai konstanta `HALAMAN_AWAL`, `PER_HALAMAN_BAWAAN`, `PER_HALAMAN_MAKSIMAL`. |

## 3. Keputusan

1. Tema hanya dirapikan, tetap setia ke Figma (pilihan Aira). Tidak ada perubahan warna, radius, atau bayangan.
2. Badge Habis tampil untuk stok 0 walau batas minimumnya 0. Ini hanya tampilan; peringatan tetap mengikuti
   `evaluasiPeringatan` (batas 0 = tanpa peringatan).
3. Placeholder cari produk dipendekkan menjadi "Kode, nama, barcode" supaya tidak terpotong di 360 px.
   Pencarian tetap mencakup merek dan ukuran.

## 4. File milik orang lain yang tersentuh

Tidak ada. Perlu dikabari ke Andrew dan Susanta: perbaikan `buttonVariants` membuat tautan `outline` di halaman
mereka kini berbingkai (misalnya "Riwayat dan ekspor CSV" di laporan, "Kembali ke kasir"), sesuai varian yang
mereka pilih.

## 5. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `tests/fondasi-aira.test.ts`: 13 lulus, ditambah kasus `per`/`halaman` pecahan dan kosong, pesan galat modul
  terbawa, kode Prisma lain (P2025), `null`, dan teks menjadi 500.
- `npm test` dengan database: 289/290 di putaran paralel (`stok opname di MySQL` bentrok, masalah lama yang
  diperbaiki PR #15). Dengan `--test-concurrency=1`: 290/290 lulus di dua putaran.
- `cabangAksi` dicek langsung (Node, `server-only` diganti modul kosong): admin memakai cabang sesi walau meminta
  cabang lain; admin tanpa cabang → 403; owner tanpa pilihan → 422.
- Visual: kategori detail terisi "Ban (barang)"; daftar produk 1280/360; saringan HP dibuka dengan chip aktif;
  kategori 1280/360 (Status dan Ubah terlihat); form tambah produk; detail produk owner 360 dan admin 1280;
  laporan dan riwayat transaksi (tautan outline berbingkai).
- **Belum diuji:** `npm run build` (server dev sedang jalan dan memakai folder `.next` yang sama), mode gelap,
  dan tes otomatis untuk komponen UI (proyek belum punya runner DOM, tidak menambah dependensi).

## 6. Dropdown area produk memakai Select shadcn

Semua `NativeSelect` di area produk diganti `Select` shadcn (Base UI): saringan kategori dan status di
`/produk`, kategori di form tambah/ubah produk, satuan di tab Satuan, dan tipe di dialog kategori.

| Bagian | Perubahan |
|---|---|
| Tema `components/ui/select.tsx` | Sebelumnya masih gaya bawaan shadcn (pil `rounded-4xl`, `bg-input/30`, 36 px). Kini sama dengan Input Figma: 40 px (`size="lg"` 44 px), `rounded-md`, `border-border-input`, `bg-surface`, `text-style-body-m`, token fokus. Popup putih berbingkai `shadow-melayang`, muncul di bawah trigger (`alignItemWithTrigger` false), lebar minimal selebar trigger dan boleh lebih lebar sampai ruang layar. Item 44 px di HP, 36 px di desktop, sorotan `bg-selected`, item terpilih tebal. Prop baru `container` di `SelectContent`. |
| Saringan | Tipe `Saringan` memakai `null` untuk "semua" (`kategoriId: number \| null`, `aktif: "true" \| "false" \| null`), sesuai pola placeholder `items` Base UI. |
| Form produk | `PilihKategori` baru di `kolom-produk.tsx`, dipasang lewat `<Controller>` di form tambah dan form ubah. `KolomUmumProduk` menerima slot `kolomKategori`. |
| Tab Satuan | `PilihSatuan` lewat `<Controller>`; memilih satuan berisi tetap (lusin) tetap mengisi isi 12. |
| Dialog kategori | Tipe lewat `<Controller>`. Popup dipasang di dalam form (`container`). |

**Temuan:** di dalam Dialog modal, popup Select yang dipasang di `<body>` bisa dibuka tetapi pilihannya tidak bisa
diklik (keyboard tetap bisa). Pencatat event menunjukkan klik sampai di `document` tetapi tidak pernah sampai ke item:
Dialog menolak klik di luar dirinya. Diperbaiki dengan `SelectContent container={ref di dalam dialog}`; aturannya
ditulis di komentar `select.tsx` untuk pemakaian berikutnya.

Dokumentasi: Base UI Select (`items`, placeholder `null`, `onValueChange`, `inputRef`, contoh Controller react-hook-form)
lewat Context7. Atribut `data-highlighted`, `data-selected`, `data-popup-open` dibaca dari
`node_modules/@base-ui/react/select/*/…DataAttributes.d.ts` (versi 1.9.0).

Uji di Chrome headless dengan klik mouse sungguhan (CDP):
- `/produk`: 19 pilihan kategori; pilih "Oli dan cairan" → baris pertama OLI-0001; status Nonaktif → keadaan kosong;
  kembali "Semua status". HP 360: item 44 px, teks 14 px, tanpa gulir horizontal, "Aksesoris dan add on" tidak terpotong.
- `/produk/baru`: placeholder "Pilih kategori"; memilih "Oli dan cairan (barang)" → saran kode OLI-0032; simpan tanpa
  kategori → "Kategori wajib diisi" dan trigger `aria-invalid`.
- `/produk/1`: kategori terisi "Ban (barang)"; tab Satuan, tambah satuan lalu pilih lusin → isi 12.
- `/kategori` dialog tambah: tipe awal Barang, pilih Jasa dengan mouse berhasil, popup tepat di bawah trigger.
- `npm run lint`, `npm run typecheck`: lulus. Tes dengan database (berurutan): 290/290 lulus.

## 7. Baris saringan dan aksi `/produk`

| Bagian | Perubahan |
|---|---|
| Kotak cari | `InputGroup` dengan ikon cari. Kotak mengisi sisa baris (`md:flex-1`, minimal 16rem), jadi di 1280 px cari dan saringan sebaris, di 1024 px saringan turun rapi. |
| Tema `components/ui/input-group.tsx` | Disamakan dengan Input Figma: 40 px, `rounded-md`, `border-border-input`, `bg-surface`, token fokus, ikon `text-fg-muted`. Halaman peringatan sudah menimpa gaya ini sendiri, tampilannya tidak berubah (dicek). |
| "Hanya stok menipis" | Dari tombol menjadi kotak label berisi `Switch` dan ikon peringatan; seluruh kotak bisa diklik. Aktif: bingkai oranye dan `bg-accent-subtle`. |
| "Kelola kategori" | Latar oranye lembut (`bg-accent-subtle`, bingkai `orange-200`, teks `text-accent-fg`) dan ikon tag. "Tambah produk" diberi ikon plus. Latar abu-abu tidak dipakai karena `bg-surface-subtle` dan `bg-selected` sama dengan latar halaman (`--color-soft`). |

Dicek visual: 1280 px (saklar mati dan hidup), 1024 px, 360 px dengan saringan terbuka, dan `/peringatan`.

Lanjutan:
- Pilihan kategori di form tambah/ubah produk: nama kategori dengan badge tipe (`LencanaTipe`, dipakai bersama
  halaman kategori), bukan lagi teks "(barang)"/"(jasa)". Label `items` berupa elemen, jadi badge juga tampil di
  kolom setelah dipilih.
- Badge Nonaktif di area produk menjadi merah (`destructive`): daftar produk, kepala detail produk, dan satuan
  nonaktif di tampilan admin.
- Kotak cari `/kategori` memakai `InputGroup` berikon cari.
- Saringan kategori di `/produk`: kategori aktif di atas, kategori nonaktif di bawah dengan badge merah Nonaktif.
  Keputusan Aira: kategori nonaktif tidak disembunyikan dari saringan karena produk lamanya tetap tampil (PRD 01
  aturan kategori 5 hanya mengecualikan form produk baru) dan owner perlu bisa mencarinya.
- Dicek visual: daftar pilihan kategori terbuka, terpilih "Jasa servis" (kolom batas minimum hilang, kode JSA-0040),
  `/kategori`, `/produk` dengan saringan Nonaktif, detail produk nonaktif di 360 px.

Navigasi halaman (`Navigasi` di `layar-produk.tsx` dan `NavigasiHalaman` di `keadaan.tsx`): tombol diberi ikon
panah kiri/kanan. Di HP keterangan "Halaman x dari y" pindah ke baris sendiri di atas tombol supaya tidak terjepit;
di layar lebar tetap sebaris. `NavigasiHalaman` juga dipakai opname, peringatan, dan harga (area Aira), jadi ikut berubah.

## 8. Selanjutnya

1. Kabari Andrew dan Susanta soal tautan outline yang kini berbingkai di halaman mereka.
2. Urutan 9 di `docs/prd/README.md`: `fitur/dropdown-shadcn` (dropdown area Aira lainnya, ikon navigasi barang
   masuk dan tinjauan harga) dari branch ini.
3. Urutan 10: penanganan P2034 (deadlock) bersama Andrew.
