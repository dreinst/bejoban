# Kasir: jasa dan detail nota

Tanggal: 14 Desember 2026. Branch: `fitur/kasir-transaksi`.

## Perubahan

- Barang berstok tetap memakai FIFO otomatis dari mesin stok Andrew.
- Jasa aktif masuk pencarian dan keranjang. Harga dibaca server dari `produk.harga_acuan`, detail memakai batch kosong, dan jasa tidak mengurangi stok.
- Jumlah barang dan jasa pada hasil transaksi dihitung terpisah, termasuk ketika kunci transaksi yang sama dikirim ulang.
- `/kasir/transaksi`: pencarian nomor nota, saringan cabang untuk owner, dan pagination.
- `/kasir/transaksi/[id]`: detail harga per potongan batch, jasa, total tersimpan, kasir, cabang, metode bayar, dan waktu WIB.
- GET daftar/detail tersedia di `/api/v1/kasir/transaksi` dan `/api/v1/kasir/transaksi/[id]`.
- Query membaca nota cabang sendiri untuk admin dan seluruh cabang untuk owner. Nomor nota di tinjauan owner Aira sekarang menjadi tautan ke detail.
- Nama/kategori produk dibaca dari master saat ini; harga, jumlah, diskon, dan subtotal dibaca dari detail transaksi tersimpan.
- Tidak menambah skema database atau dependensi.

## Verifikasi

- Sebelum perubahan: 178 tes yang berjalan lulus dan typecheck lulus.
- Tes hitungan jasa gagal sebelum implementasi, lalu lulus setelah implementasi.
- Sesudah perubahan: 185 tes yang berjalan lulus. Ini mencakup hitungan jasa, pembatasan query nota per cabang dengan reader memori, pencarian, dan batas halaman.
- `npm run typecheck` dan `npm run lint` lulus.
- `npm run build -- --webpack` lulus, termasuk route baru.
- Tinjauan kode independen tidak menemukan masalah konkret yang harus diperbaiki; verifikasi MySQL dan browser tetap diperlukan sebelum rilis.
- Tabel memakai header semantik dan caption mengikuti Modern Web Guidance serta komponen tabel tim.
- Tes MySQL dilewati karena `DATABASE_URL_UJI` tidak diisi. MySQL80 lokal tidak berjalan, dan percobaan menyalakannya gagal karena hak Windows.
- `tests/kasir-jasa-db.test.ts` menyiapkan fixture di dalam transaksi yang selalu di-rollback: barang mengambil dua batch, jasa tanpa stok, harga nota bertahan setelah harga master diubah, dan admin cabang lain ditolak. Tes ini belum dijalankan ke MySQL.
- Tampilan dan checkout belum diuji melalui browser dengan data database. Perlu uji lokal/staging sebelum rilis.

## Koordinasi dan pekerjaan berikutnya

- Andrew: daftar halaman mendapat dua route kasir; tidak ada perubahan mesin stok. Koneksi DB bersama melalui SSH tetap membutuhkan akun dan public key yang didaftarkan.
- Aira: tautan nomor transaksi di `baris-tinjauan.tsx` menuju halaman detail baru. Kontrak tinjauan owner tidak diubah.
- Selanjutnya: diskon manual beserta pencatatan tinjauan, void dan pengembalian stok, serta ekspor penjualan. Aturan diskon dan void masih perlu dipastikan tim.
- Tahap ini belum dirilis. Uji MySQL dan browser perlu diselesaikan sebelum merge dan rilis staging.
