# 4. Barang Masuk per Batch (Aira)

Branch: `fitur/barang-masuk` (dibuat dari `fitur/peringatan-stok`, karena PR #3 dan #4 belum di-merge)
Tanggal: 6 Desember 2026
Acuan: `docs/prd/02-barang-masuk.md`

**Status:** fitur F1b selesai. Semua kriteria selesai PRD 02 sudah diuji lewat tes database dan HTTP ke server dev.
Tampilan belum dicek visual di peramban (lihat bagian 6).

---

## 1. Yang dibuat

| Bagian | File |
|---|---|
| Fungsi murni | `src/features/barang-masuk/server/hitung.ts`: `hitungBaris`, `putuskanHargaBatch`, `peringatanLunak` |
| Skema Joi | `skema.ts`: `skemaBarangMasuk`, `skemaFilterBarangMasuk` |
| Tipe | `tipe.ts` (input, DTO daftar, detail, hasil simpan) |
| Inti transaksi | `server/simpan-tx.ts` (tanpa `server-only`, dipakai aksi dan tes), `server/validasi-baris.ts` |
| Aksi dan query | `server/aksi.ts` (`simpanBarangMasuk` lewat `jalankanMutasi`), `server/query.ts` (daftar, detail), `server/cabang.ts` |
| API | `GET/POST /api/v1/barang-masuk`, `GET /api/v1/barang-masuk/:id` |
| Klien | `hooks.ts`, `komponen/*` (daftar, form dengan `useFieldArray`, combobox produk `cmdk`, ringkasan, detail) |
| Halaman | `/barang-masuk` (placeholder diganti), `/barang-masuk/baru` (`?produkId=`), `/barang-masuk/[id]` |

Urutan simpan dalam satu transaksi:
1. Cek cabang ada, lalu muat produk dan satuan semua baris sekaligus. Baris yang tidak sah ditolak dengan 422 per kolom
   (`baris.1.produkId`: produk jasa, nonaktif, atau tidak ada; `baris.0.satuanId`: bukan milik produk atau nonaktif).
2. `ambilNomorBerikut(tx, "BM", cabangId)`, lalu header `barang_masuk`.
3. Baris diproses urut `produkId`, supaya dua dokumen dengan produk yang sama mengunci baris dalam urutan yang sama
   (tidak deadlock). Respons tetap mengikuti urutan input. Untuk setiap baris:
   1. `detail_barang_masuk`;
   2. baris `stok_cabang` disiapkan bila belum ada, dengan batas minimum cabang lain;
   3. `tambahStokBatch` milik Andrew (kunci, batch, stok, buku stok);
   4. aturan harga;
   5. `evaluasiPeringatan`.
4. `log_aktivitas` `barang_masuk_dibuat`.
5. Setelah commit, route handler mengirim `barang-masuk:baru` (cabang dan owner), `pengajuan:baru` (owner),
   `master:berubah` (bila harga acuan berubah), dan event peringatan. `stok:berubah` disiarkan Andrew dari `buku_stok`.

Form: header (cabang hanya bisa dipilih owner), baris dinamis dengan "= N pcs", harga beli per pcs, harga acuan,
badge "Perlu persetujuan owner", dan peringatan lunak. Isinya dihitung dengan fungsi murni yang sama seperti server.
"Periksa ringkasan" menampilkan ringkasan; tombol simpan nonaktif dengan label "Menyimpan…" selama request, lalu
diarahkan ke detail dokumen.

## 2. Keputusan dan perbedaan dari PRD

1. **Produk tanpa harga acuan (null)** (keputusan tim, 6 Des 2026; menggantikan keputusan awal "admin langsung mengisi
   acuan", karena hanya owner yang boleh menentukan harga acuan):
   - batch langsung memakai harga input, jadi barang tetap bisa dijual;
   - admin: dibuat pengajuan `restock` dengan `hargaLama` = `hargaBaru` = harga input (kolom wajib). Harga acuan
     tetap kosong dan baru terisi saat owner menyetujui (aturan 5 PRD 04 untuk semua `restock`);
   - owner: harga input langsung menjadi harga acuan (ditambah `riwayat_harga`).
   Peringatan lunak ">30%" dilewati. Kasusnya jarang: produk baru wajib punya harga acuan, dan di database lokal
   tidak ada produk barang tanpa acuan.
2. **Admin yang mengirim `cabangId`** dicek dengan `pastikanCabang` → 403 bila bukan cabangnya. `cabangAksi` sendiri
   mengabaikan nilai itu; pengecekan ditambahkan di aksi barang masuk supaya sesuai kriteria PRD.
3. **Tanggal terima tidak sebelum tanggal pesan** dibandingkan per tanggal WIB. Tanggal pesan tidak punya jam, jadi
   barang yang diterima pukul 06.30 WIB di hari pesan tetap sah.
4. `hargaBeliPcs` dibulatkan dengan `Math.round`. Hasilnya sama dengan `bulatkanRupiah(…, "terdekat")` untuk bilangan
   positif, dan fungsi ini juga dipakai form di browser tanpa runtime Prisma.
5. Dokumen cabang lain dijawab 404 untuk admin (bukan 403), supaya keberadaannya tidak bocor.
6. `statusHargaBanyakBatch` di `src/features/produk/server/query-detail.ts` kini diekspor dan dipakai detail barang
   masuk. Nanti diganti `statusHargaBatch` dari fitur harga.
7. `joiResolver` tidak membedakan tipe nilai form dan hasil validasi. Form memakai pembungkus `resolverBarangMasuk`:
   galat diformat `joiResolver`, nilai yang lolos diambil dari `validasi` Joi (tanpa `as`).
8. Dokumentasi Context7: Joi (`array.unique`, `date`), react-hook-form (`useFieldArray`), TanStack Query
   (`queryOptions`, `useQueries`), dan cmdk (`shouldFilter`). Tipe `@hookform/resolvers/joi` dibaca langsung dari
   `node_modules`.

## 3. File milik orang lain yang tersentuh

Tidak ada. Halaman `/barang-masuk` dari kerangka Andrew diisi sesuai aturan (placeholder diganti, `<Dijaga>` tetap).
Sub-halaman tidak perlu didaftarkan karena `cariHalaman` ikut mencocokkan awalan `/barang-masuk/`.

## 4. Hasil uji

- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test`: 123 lulus, 0 gagal. Termasuk 23 kasus di `tests/barang-masuk.test.ts`: ketiga fungsi murni (2 karton
  isi 12 @ Rp1.080.000 → 24 pcs @ Rp90.000, pembulatan, harga acuan null) dan skema (harga kosong, jumlah negatif
  atau 0, tanggal besok, tanggal sebelum pesan, produk ganda, tanpa baris).
- `tests/barang-masuk-db.test.ts` (8 kasus) dijalankan ke MySQL lokal, karena `DATABASE_URL_UJI` belum diisi.
  Semuanya lulus:
  - batch 24 pcs dengan detail karton/2/12, buku stok +24, dan peringatan aktif tertutup;
  - pengajuan restock dari admin, perubahan harga acuan oleh owner, dan produk tanpa harga acuan (admin: pengajuan
    dan acuan tetap kosong; owner: langsung menjadi acuan);
  - produk jasa → 422 tanpa data tersimpan, dan satuan bukan milik produk → 422;
  - dua dokumen bersamaan → nomor berurutan dan stok konsisten.
- Uji HTTP ke server dev (skrip sementara di luar repo, token sesi dibuat dengan `buatToken`): 20 pemeriksaan lulus.
  - Tanpa sesi → 401; admin Karanglo mengirim cabang Toko Utama → 403; owner tanpa cabang → 422.
  - Harga kosong, jumlah negatif atau 0, tanggal besok, dan produk jasa → 422; tidak ada dokumen tersimpan.
  - Admin Karanglo 20 pcs harga Rp900.000 (acuan Rp850.000): batch Rp850.000, status menunggu, stok +20.
    Perangkat Toko Utama menerima perubahan stok 139 ms sejak request dikirim. Owner menerima `barang-masuk:baru`
    dan `pengajuan:baru`; admin Toko Utama tidak menerimanya.
  - Owner harga Rp950.000: batch Rp950.000 dan harga acuan ikut berubah.
  - Daftar: admin hanya melihat cabangnya, owner melihat semua. Detail dokumen Karanglo: admin Toko Utama 404.
  - Halaman `/barang-masuk`, `/barang-masuk/baru?produkId=…`, dan `/barang-masuk/[id]` → 200.
- Data uji dibersihkan. Hanya `nomor_urut` BM hari ini di database lokal yang ikut bertambah.

## 5. Selanjutnya

1. Cek tampilan di peramban (360 px dan desktop): form baris dinamis, combobox produk, ringkasan, daftar, detail.
2. Fitur harga (`04`): pastikan unit test persetujuan mencakup pengajuan `restock` untuk produk tanpa harga acuan
   (`hargaLama` = `hargaBaru`). Aturan 5 PRD 04 sudah mengisi harga acuan dan `riwayat_harga` untuk semua `restock`.
3. Kembali ke `fitur/peringatan-stok` untuk sisa `03`: API, halaman `/peringatan` dan `/peringatan/batas`,
   `LoncengPeringatan`. Tombol "Catat barang masuk" di kartu peringatan → `/barang-masuk/baru?produkId=`.
4. PR: urutannya #3 fondasi → #4 produk → peringatan → barang masuk.
