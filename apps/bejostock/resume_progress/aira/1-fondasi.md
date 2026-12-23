# 1. Fondasi Fitur Aira (Aira)

Branch: `fitur/aira-fondasi`
Tanggal: 6 Desember 2026
Acuan: `docs/prd/00-konteks-umum.md` (bagian Migration dan Helper bersama)

**Status:** fondasi selesai dan teruji. Komponen shadcn sudah memakai tema Figma, migration `fitur-aira`
terpasang, helper bersama siap dipakai fitur F1–F4. Belum ada halaman fitur Aira (masih placeholder).

---

## 1. shadcn/ui disesuaikan dengan tema Figma

Instalasi shadcn (`components.json`, gaya `base-maia`, berbasis `@base-ui/react`) menimpa 5 komponen buatan Andrew
dan membuat 63 error TypeScript. Yang diperbaiki:

| Masalah | Perbaikan |
|---|---|
| Button, Badge, Input, Card, Table tertimpa (props `varian`, `ukuran`, `memuat`, `nada`, `label`, `galat` hilang) | Tetap komponen shadcn dengan gaya Figma, dan tetap menerima props lama. Kode Andrew tidak diubah |
| Variabel warna shadcn masih hitam-putih bawaan | `--primary`, `--background`, `--card`, `--border`, `--ring`, dll. diisi dari token Figma; ikut mode Dark otomatis |
| `bg-accent` dipakai dua arti (oranye brand vs sorotan menu shadcn) | `bg-accent` tetap oranye; sorotan menu di dropdown/select/menubar/context-menu/combobox memakai `bg-selected` |
| `cn` (paket shadcn) membuang `text-style-*` karena dikira warna teks | `src/lib/utils.ts`: `cn` dikonfigurasi dengan grup `text-style` dan bayangan Figma |
| Font DM Sans dimuat dua kali (Google + fontsource), `--font-sans` merujuk dirinya sendiri | Hapus `next/font/google` di `layout.tsx`; judul shadcn (`font-heading`) memakai Rubik |
| Radius Figma (5/8/10) tertimpa | Dikembalikan; `--radius: 10px` |
| Lint error di `use-mobile.ts` dan `carousel.tsx` bawaan shadcn | Diperbaiki (`useSyncExternalStore`, `requestAnimationFrame`) |

Cara pakai:
- Kode baru: impor langsung dari file komponen, misalnya `import { Button } from "@/components/ui/button"`, pakai API shadcn (`variant`, `size`).
- `@/components/ui` (barrel) tetap ada untuk kode lama. Di barrel itu `TableHead` = `<thead>` dan `TableHeaderCell` = `<th>` (penamaan lama).
- Varian tombol: `default` (oranye, = `utama`), `outline` (= `sekunder`), `ghost`, `destructive` (= `bahaya`), `secondary`, `link`.
- Varian badge: `default` (= `owner`), `secondary` (= `netral`), `outline` (= `garis`), `destructive` (= `bahaya`), `sukses`, `peringatan`, `gelap`.

## 2. Migration `20261206090000_fitur_aira`

Sesuai PRD bagian 10:
- Tabel baru: `satuan`, `produk_satuan`, `nomor_urut`, `tinjauan_transaksi`.
- `cabang.kode` (BTU, KRG), `kategori.nama` unik (tidak peka huruf besar).
- `detail_barang_masuk`: `satuan_id`, `jumlah_satuan`, `isi_satuan`, `harga_beli_satuan` (jumlah dan harga lama tetap per pcs).
- `batch_stok`: `sumber` (barang_masuk, opname, transfer), `opname_id`, `detail_barang_masuk_id` jadi opsional.
- `pengajuan_harga`: `dibuat`, `catatan_keputusan`, tipe `ubah_batch`.
- `stok_opname`: `nomor`, `catatan_owner`. `detail_opname`: `alasan_selisih` jadi enum (rusak, hilang, salah_catat) + `keterangan_selisih`.

SQL disusun manual supaya aman untuk database yang sudah berisi data: kolom wajib ditambah sebagai NULL, diisi,
baru dijadikan NOT NULL/UNIQUE. Relasi opsional baru memakai `ON DELETE RESTRICT` (dokumen tidak pernah dihapus).

Seed: kode cabang, 3 satuan (pcs 1, lusin 12, karton per produk), `produk_satuan` pcs untuk setiap produk barang,
karton isi 12 untuk oli, dan kolom satuan di detail barang masuk.

## 3. Helper bersama (`src/lib`)

| File | Isi |
|---|---|
| `api.ts` | `GalatApi`, `responsSukses`, `responsGalat`, `bacaJson`, `validasi` (Joi, pesan Bahasa Indonesia), `opsiJoi` (juga untuk `joiResolver`), `ambilHalaman`, `tanganiRute` |
| `akses.ts` | `wajibSesi` (401), `wajibPeran` (403 + log), `pastikanCabang`, `cabangAksi` (admin selalu cabang dari sesi) |
| `rupiah.ts` | `formatRupiah` ("Rp 850.000", aman di klien), `bulatkanRupiah(d, "terdekat" \| "bawah")` |
| `waktu.ts` | `tanggalWIB`, `tanggalNomorWIB`, `awalHariWIB`, `formatWaktuWIB` |
| `nomor.ts` | `ambilNomorBerikut(tx, jenis, cabangId)` → `BM-BTU-261206-0001`, `formatNomor` |
| `realtime-tipe.ts` | Daftar event dan isinya (PRD bagian 9) |
| `realtime.ts` | Server: `kirimEvent`, `kirimSemua`, `dengarEvent`, `ruangSesi`, `bolehTerima` |
| `realtime-klien.ts` | Klien: `useEventRealtime(nama, handler)`, `useSaatTersambungUlang` |

`tanganiRute` juga menerjemahkan galat modul Andrew: `GalatAkses`/`GalatAksesCabang` → 403, `GalatStok` → 422,
Prisma `P2002` → 409, JSON rusak → 400, selain itu 500 tanpa membocorkan pesan internal.

## 4. Keputusan dan perbedaan dari PRD

1. **Realtime memakai SSE Andrew, bukan Socket.IO.** Event fitur Aira lewat koneksi `/api/stok/siaran` yang sama
   sebagai `event: aplikasi`, disaring per ruang sesi. `stok:berubah` diambil dari siaran stok Andrew (buku_stok).
   Papan event ada di memori satu proses: cukup untuk `next start` satu proses di VPS.
2. Sesi memakai `uid` (bukan `penggunaId` seperti di PRD). `akses.ts` membungkus sesi Andrew, bukan membuat ulang.
3. Variabel database tes tetap `DATABASE_URL_UJI` (milik Andrew), bukan `DATABASE_URL_TEST`.
4. Format rupiah dan waktu memakai ulang `src/lib/format.ts` Andrew supaya tampilan seragam.

## 5. File Andrew yang ikut diubah (perlu dikabari)

- `src/app/api/stok/siaran/route.ts`, `src/features/stok/realtime.tsx`: tambahan kecil untuk meneruskan event aplikasi (`useSiaranAplikasi`).
- `prisma/seed-contoh-andrew.ts`, `scripts/simulasi-stok.ts`, `tests/stok-db.test.ts`: isi kolom satuan (pcs) yang sekarang wajib.

## 6. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test`: 62 lulus (13 baru di `tests/fondasi-aira.test.ts`: rupiah, waktu WIB, nomor, format API, ruang realtime).
- MySQL: migration terpasang, `prisma migrate diff` tidak menemukan perbedaan, stok konsisten dengan total sisa batch.
- `ambilNomorBerikut` diuji ke MySQL: berurutan, terpisah per jenis/cabang, tanggal mengikuti WIB, batal ikut rollback.

## 7. Selanjutnya

1. PR `fitur/aira-fondasi` ditinjau Andrew (ada perubahan skema dan `package.json`).
2. `01-produk-kategori-satuan.md` di branch `fitur/produk-satuan`.
3. Belum ada: provider React Query di kerangka aplikasi (dibuat saat halaman pertama yang memakainya).
4. `SESSION_SECRET` di `.env` lokal harus diisi supaya bisa masuk.
