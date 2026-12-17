/**
 * Daftar area fitur dan pemiliknya. Satu sumber untuk beranda, halaman placeholder, dan README.
 * Pembagian Aira dan Susanta masih USULAN, perlu disepakati tim (lihat README).
 */
export type Pemilik = "Andrew" | "Aira (usulan)" | "Susanta (usulan)";

export type Area = {
  path: string;
  judul: string;
  pemilik: Pemilik;
  /** Folder kode fitur di src/features. */
  folder: string;
  useCase: string;
  ringkas: string;
};

export const daftarArea: Area[] = [
  {
    path: "/masuk",
    judul: "Masuk dan hak akses",
    pemilik: "Andrew",
    folder: "auth",
    useCase: "UC-01, UC-12 (pengguna)",
    ringkas: "Login per peran (owner, admin Toko Utama, admin Karanglo), sesi multi-perangkat, pemeriksaan hak akses di server.",
  },
  {
    path: "/pengguna",
    judul: "Kelola pengguna",
    pemilik: "Andrew",
    folder: "pengguna",
    useCase: "UC-12 (pengguna)",
    ringkas: "Tambah akun, ubah nama, peran, dan cabang, ganti sandi, serta nonaktifkan akun.",
  },
  {
    path: "/stok",
    judul: "Stok lintas cabang real-time",
    pemilik: "Andrew",
    folder: "stok",
    useCase: "UC-02",
    ringkas: "Satu tabel stok dua cabang yang berubah sendiri (Server-Sent Events) setiap ada transaksi, barang masuk, atau opname.",
  },
  {
    path: "/forecasting",
    judul: "Forecasting dan rekomendasi restock",
    pemilik: "Andrew",
    folder: "forecasting",
    useCase: "UC-11",
    ringkas: "Grafik aktual lawan prediksi, kartu ringkas, dan rekomendasi restock per cabang. Model dari DS dan AE.",
  },
  {
    path: "/dashboard",
    judul: "Dashboard owner",
    pemilik: "Andrew",
    folder: "forecasting",
    useCase: "UC-09",
    ringkas: "Beranda owner: ringkasan dua cabang hari ini. Desainnya ada di section Fitur Susanta (F2), pemilik perlu disepakati.",
  },
  {
    path: "/produk",
    judul: "Produk dan satuan",
    pemilik: "Aira (usulan)",
    folder: "produk",
    useCase: "UC-12 (master produk)",
    ringkas: "Daftar dan form produk, konversi satuan. Hanya owner yang membuat dan mengubah produk serta satuannya; admin melihat saja.",
  },
  {
    path: "/kategori",
    judul: "Kategori produk",
    pemilik: "Aira (usulan)",
    folder: "produk",
    useCase: "UC-12 (kategori)",
    ringkas: "Kategori diisi owner. Kategori jasa tidak memakai stok.",
  },
  {
    path: "/barang-masuk",
    judul: "Barang masuk dan batch",
    pemilik: "Aira (usulan)",
    folder: "barang-masuk",
    useCase: "UC-05",
    ringkas: "Catat penerimaan, bentuk batch FIFO per produk per cabang dengan harga beli dan harga jual.",
  },
  {
    path: "/harga",
    judul: "Persetujuan harga dan diskon",
    pemilik: "Aira (usulan)",
    folder: "harga",
    useCase: "UC-06a, UC-06b",
    ringkas: "Admin mengajukan harga batch restock atau diskon per item, owner menyetujui, notifikasi real-time.",
  },
  {
    path: "/opname",
    judul: "Stok opname",
    pemilik: "Aira (usulan)",
    folder: "opname",
    useCase: "UC-08",
    ringkas: "Hitung fisik dengan alasan selisih. Alur DRAFT, SUBMITTED, FINALIZED.",
  },
  {
    path: "/peringatan",
    judul: "Peringatan stok dan batas minimum",
    pemilik: "Aira (usulan)",
    folder: "peringatan",
    useCase: "UC-03, UC-07",
    ringkas: "Batas minimum per cabang diatur owner, peringatan aktif dan ditutup mengikuti state di papan.",
  },
  {
    path: "/kasir",
    judul: "Kasir dan transaksi",
    pemilik: "Susanta (usulan)",
    folder: "kasir",
    useCase: "UC-04, UC-14",
    ringkas: "Input penjualan dan servis, harga batch FIFO, idempotency, void, nota digital.",
  },
  {
    path: "/laporan",
    judul: "Laporan dan rekap",
    pemilik: "Susanta (usulan)",
    folder: "laporan",
    useCase: "UC-10, UC-15",
    ringkas: "Rekap harian dan bulanan, barang masuk dan keluar, impor data historis Kasir Pintar.",
  },
  {
    path: "/log",
    judul: "Log aktivitas dan transfer stok",
    pemilik: "Susanta (usulan)",
    folder: "log",
    useCase: "Pemantauan admin, UC-13 (opsional)",
    ringkas: "Log aktivitas admin untuk owner dan pemindahan stok antar cabang (opsional).",
  },
];
