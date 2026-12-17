# 8. Redesign UI/UX Notifikasi Peringatan Stok (Aira)

Branch: `fitur/peringatan-redesign` (dari `main` `1245ebc`)
Tanggal: 16 Desember 2026
Acuan: `docs/prd/03-peringatan-stok.md`, lanjutan `5-peringatan-stok.md`

**Status:** selesai, di-merge lewat PR #11 (16 Des 2026, diaudit Andrew). Catatan audit Andrew dikerjakan di
`9-peringatan-perbaikan.md`. Dicek visual di Chrome headless (desktop 1280 px dan HP 360 px, owner dan admin).

---

## 1. Yang diubah

| Bagian | Perubahan |
|---|---|
| Lonceng (`lonceng-peringatan.tsx`) | Klik membuka popover (Base UI) berisi ringkasan "N habis · N menipis", 5 peringatan paling gawat dengan bar stok, tombol ikon "Catat barang masuk", dan "Lihat semua peringatan". Pratinjau baru diambil saat popover dibuka. Nama cabang hanya tampil untuk owner (ringkasan berisi lebih dari satu cabang). |
| Toast | Judul "Stok habis" atau "Stok menipis" sesuai jumlah, dan tombol "Lihat" ke `/peringatan`. Event peringatan kini menyegarkan semua query peringatan supaya pratinjau lonceng ikut baru. |
| Halaman (`layar-peringatan.tsx`) | Kartu ringkasan Semua/Habis/Menipis berikon yang juga menjadi saringan (aktif: border abu-abu tua, centang, label tebal; tidak aktif: kursor tangan, terangkat dan berbayang saat hover). Mengganti saringan tidak lagi memasang ulang daftar, jadi daftar lama tetap tampil pudar selama hasil baru dimuat; kotak cari berikon dengan tombol "Cari" (jalan saat tombol atau Enter ditekan, mengosongkan kotak langsung menampilkan semua); tab shadcn "Aktif" (dengan angka) dan "Riwayat 30 hari" berikon, permukaan putih, tab aktif abu-abu (teks tetap gelap saat aktif dan hover). Di desktop statistik di kiri, pencarian dan cabang di kanan; di HP bertumpuk. Ada keadaan kosong terpisah untuk tidak ada peringatan, pencarian tanpa hasil, dan saringan tingkat yang kosong. |
| Kartu (`kartu-peringatan.tsx`) | Tombol "Catat barang masuk" oranye (primary, juga di popover). Ikon dan badge tingkat (Habis merah, Menipis kuning), bar sisa stok dibanding batas, stok cabang lain ditonjolkan hijau bila masih ada, nama cabang hanya untuk owner. Kartu riwayat memakai ikon centang dan badge "Aman". |
| Komponen bersama baru | `komponen/tingkat.tsx` (`tingkatDari`, `IkonTingkat`, `BarStok`, `AngkaStok`), dipakai kartu dan popover. |
| Server | Daftar aktif diurutkan stok paling sedikit dulu; filter baru `tingkat=habis\|menipis` (Joi); ringkasan ditambah `totalHabis` dan `perCabang[].habis`. |

## 2. Keputusan

1. Tingkat dihitung dari stok 0 (habis) atau bukan (menipis). Peringatan aktif selalu stoknya ≤ batas, jadi tidak perlu membandingkan kolom.
2. Bentuk `RingkasanPeringatanDto` hanya ditambah field, jadi pemakai lama (`layar-tinjauan.tsx`) tetap jalan.
3. Latar bawaan `TabsList` shadcn (`bg-muted`) sama dengan latar halaman sehingga tab tidak terlihat. Atas permintaan Aira, gaya baru (putih berbingkai, tab aktif abu-abu, teks selalu gelap) dijadikan **varian default** di `src/components/ui/tabs.tsx`, jadi semua tab ikut: peringatan, harga, dan detail produk (detail produk pindah dari varian `line` ke default).
4. Dokumentasi: Base UI Popover (controlled `open`/`onOpenChange`) lewat Context7. `actionProps` toast dibaca dari `node_modules/@base-ui/react/toast/useToastManager.d.ts`.

## 3. File milik orang lain yang tersentuh

Tidak ada. `sidebar.tsx` (Andrew) tetap memanggil `LoncengPeringatan` dengan props yang sama.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`: lulus.
- `npm test`: 176 lulus, 0 gagal (tes database dilewati karena `DATABASE_URL_UJI` tidak diisi).
- API (owner): tanpa saringan urut Karanglo 3 lalu Toko Utama 5; `tingkat=habis` → 0; `tingkat=menipis` → 2; `tingkat=salah` → 422; ringkasan berisi `totalHabis` dan `habis` per cabang.
- Visual: tombol Cari dengan kata "zzz" → "Tidak ada yang cocok"; halaman owner desktop, popover owner desktop, halaman dan popover admin 360 px, tab Riwayat kosong, saringan Habis kosong 360 px.
- **Belum dicek visual:** kartu berstatus habis dan kartu riwayat berisi data (data lokal tidak punya contohnya), dan mode gelap.

## 5. Selanjutnya

1. Commit dan buat PR bila sudah disetujui.
