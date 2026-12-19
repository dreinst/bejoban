/**
 * Hak akses per peran. Satu sumber untuk proxy, penjaga halaman, aksi server, dan sidebar.
 * Matriks mengikuti papan "Hak Akses (Draf 2)" dan section "Fitur Andrew" di Figma.
 * Berkas ini murni (tanpa database dan tanpa Next) supaya bisa dites dan dipakai di proxy.
 */

export type Peran = "owner" | "admin";

/** Isi sesi yang dipakai di seluruh aplikasi. Admin selalu punya cabangId, owner null. */
export type Sesi = {
  uid: number;
  peran: Peran;
  cabangId: number | null;
  username: string;
};

export type Halaman = {
  jalur: string;
  judul: string;
  peran: readonly Peran[];
};

const SEMUA: readonly Peran[] = ["owner", "admin"];
const OWNER: readonly Peran[] = ["owner"];

/**
 * Halaman yang dijaga. Jalur yang tidak terdaftar di sini tidak dijaga peran (misalnya /masuk dan /style).
 * Halaman baru di dalam src/app/(aplikasi) WAJIB didaftarkan di sini (dicek oleh tests/halaman-dijaga.test.ts).
 */
export const daftarHalaman: readonly Halaman[] = [
  { jalur: "/kasir/transaksi/[id]", judul: "Detail nota", peran: SEMUA },
  { jalur: "/kasir/transaksi", judul: "Riwayat transaksi", peran: SEMUA },
  { jalur: "/kasir", judul: "Kasir", peran: SEMUA },
  { jalur: "/stok", judul: "Stok lintas cabang", peran: SEMUA },
  { jalur: "/barang-masuk", judul: "Barang masuk", peran: SEMUA },
  { jalur: "/opname", judul: "Stok opname", peran: SEMUA },
  // Batas minimum diatur owner. Harus sebelum "/peringatan" (cariHalaman ambil yang pertama cocok).
  { jalur: "/peringatan/batas", judul: "Batas minimum stok", peran: OWNER },
  { jalur: "/peringatan", judul: "Peringatan stok", peran: SEMUA },
  // Antrean tinjauan khusus owner. Harus sebelum "/harga" (cariHalaman ambil yang pertama cocok).
  { jalur: "/harga/tinjauan", judul: "Tinjauan transaksi", peran: OWNER },
  // Admin mengajukan harga batch, owner menyetujui. /harga/ajukan dan /harga/[id] ikut aturan ini.
  { jalur: "/harga", judul: "Persetujuan harga dan diskon", peran: SEMUA },
  // Admin hanya melihat produk; menambah produk khusus owner. Harus sebelum "/produk" (cariHalaman ambil yang pertama cocok).
  { jalur: "/produk/baru", judul: "Tambah produk", peran: OWNER },
  { jalur: "/produk", judul: "Produk", peran: SEMUA },
  { jalur: "/akses-ditolak", judul: "Akses ditolak", peran: SEMUA },
  // Semua peran mengganti sandinya sendiri di sini; kelola akun lain khusus owner.
  { jalur: "/akun", judul: "Akun saya", peran: SEMUA },
  { jalur: "/pengguna", judul: "Kelola pengguna", peran: OWNER },
  { jalur: "/dashboard", judul: "Dashboard", peran: OWNER },
  { jalur: "/forecasting", judul: "Forecasting dan restock", peran: OWNER },
  { jalur: "/pengaturan", judul: "Pengaturan", peran: OWNER },
  { jalur: "/kategori", judul: "Kategori produk", peran: OWNER },
  { jalur: "/laporan", judul: "Laporan dan rekap", peran: OWNER },
  { jalur: "/log", judul: "Log aktivitas", peran: OWNER },
];

/** Halaman yang memuat jalur ini (cocok persis atau sebagai awalan segmen). */
export function cariHalaman(jalur: string): Halaman | undefined {
  return daftarHalaman.find((h) => jalur === h.jalur || jalur.startsWith(`${h.jalur}/`));
}

/** true kalau halaman tidak dijaga peran, atau peran sesi termasuk yang boleh. */
export function bolehBukaHalaman(sesi: Pick<Sesi, "peran">, jalur: string): boolean {
  const h = cariHalaman(jalur);
  return !h || h.peran.includes(sesi.peran);
}

/** Beranda tiap peran: admin cabang ke Kasir cabangnya, owner ke Dashboard semua cabang. */
export function berandaPeran(sesi: Pick<Sesi, "peran">): string {
  return sesi.peran === "owner" ? "/dashboard" : "/kasir";
}

/**
 * Tujuan sesudah masuk. Alamat `ke` hanya dipakai kalau jalur internal dan boleh dibuka peran itu,
 * supaya tautan dari luar tidak bisa membelokkan ke situs lain.
 */
export function tujuanSesudahMasuk(sesi: Pick<Sesi, "peran">, ke: string | null | undefined): string {
  if (ke && ke.startsWith("/") && !ke.startsWith("//") && !ke.startsWith("/\\") && ke !== "/masuk") {
    const jalur = ke.split(/[?#]/)[0];
    if (cariHalaman(jalur) && bolehBukaHalaman(sesi, jalur)) return ke;
  }
  return berandaPeran(sesi);
}

/**
 * Alasan akun tidak boleh masuk atau memakai sesinya, atau null kalau boleh. Dipakai form masuk dan `ambilSesi`,
 * jadi akun yang dinonaktifkan owner ditolak saat masuk dan sesi yang sedang berjalan ikut berakhir.
 */
export function alasanTolakAkun(akun: {
  aktif: boolean;
  peran: Peran;
  cabangId: number | null;
}): "nonaktif" | "tanpa-cabang" | null {
  if (!akun.aktif) return "nonaktif";
  // Admin tanpa cabang adalah data rusak: tolak daripada memberi akses lintas cabang.
  if (akun.peran === "admin" && akun.cabangId === null) return "tanpa-cabang";
  return null;
}

/**
 * Token membawa peran dan cabang saat masuk, dan proxy memakai isi token itu untuk lapis pertama. Kalau owner
 * mengubah peran atau cabang akun, token lama tidak lagi cocok dengan database, jadi sesinya dianggap berakhir
 * dan pengguna masuk ulang. Tanpa ini, admin yang dinaikkan jadi owner tetap ditolak proxy sampai keluar sendiri.
 */
export function sesiMasihSesuai(
  token: Pick<Sesi, "peran" | "cabangId">,
  akun: { peran: Peran; cabangId: number | null },
): boolean {
  const cabangAkun = akun.peran === "owner" ? null : akun.cabangId;
  return token.peran === akun.peran && token.cabangId === cabangAkun;
}

/* ---------- Aksi ---------- */

/** Owner boleh mengubah stok semua cabang, admin hanya cabangnya sendiri. */
export function bolehUbahStokCabang(sesi: Pick<Sesi, "peran" | "cabangId">, cabangId: number): boolean {
  if (sesi.peran === "owner") return true;
  return sesi.cabangId !== null && sesi.cabangId === cabangId;
}

/** Semua peran boleh melihat stok kedua cabang. */
export function bolehLihatStokSemuaCabang(sesi: Pick<Sesi, "peran">): boolean {
  return sesi.peran === "owner" || sesi.peran === "admin";
}

/** Forecasting, rekomendasi restock, dan ubah status rekomendasi hanya untuk owner. */
export function bolehKelolaForecasting(sesi: Pick<Sesi, "peran">): boolean {
  return sesi.peran === "owner";
}

/* ---------- Menu ---------- */

export type IkonMenu =
  | "dashboard"
  | "kasir"
  | "stok"
  | "barang-masuk"
  | "opname"
  | "peringatan"
  | "persetujuan"
  | "forecasting"
  | "laporan"
  | "log"
  | "pengaturan";

export type ItemMenu = { jalur: string; label: string; ikon: IkonMenu; lencana?: "pengajuan" };

// Urutan menu persis seperti "Perbandingan sidebar" di Figma.
const menuAdmin: ItemMenu[] = [
  { jalur: "/kasir", label: "Kasir", ikon: "kasir" },
  { jalur: "/stok", label: "Stok lintas cabang", ikon: "stok" },
  { jalur: "/barang-masuk", label: "Barang masuk", ikon: "barang-masuk" },
  { jalur: "/opname", label: "Stok opname", ikon: "opname" },
  { jalur: "/peringatan", label: "Peringatan stok", ikon: "peringatan" },
  // Admin mengajukan harga batch di sini; tanpa lencana karena yang memutuskan owner.
  { jalur: "/harga", label: "Pengajuan harga", ikon: "persetujuan" },
];

const menuOwner: ItemMenu[] = [
  { jalur: "/dashboard", label: "Dashboard", ikon: "dashboard" },
  { jalur: "/kasir", label: "Kasir", ikon: "kasir" },
  { jalur: "/stok", label: "Stok lintas cabang", ikon: "stok" },
  { jalur: "/barang-masuk", label: "Barang masuk", ikon: "barang-masuk" },
  { jalur: "/opname", label: "Stok opname", ikon: "opname" },
  { jalur: "/harga", label: "Persetujuan", ikon: "persetujuan", lencana: "pengajuan" },
  { jalur: "/forecasting", label: "Forecasting", ikon: "forecasting" },
  { jalur: "/laporan", label: "Laporan dan rekap", ikon: "laporan" },
  { jalur: "/log", label: "Log aktivitas", ikon: "log" },
  { jalur: "/pengaturan", label: "Pengaturan", ikon: "pengaturan" },
];

export function menuPeran(peran: Peran): ItemMenu[] {
  return peran === "owner" ? menuOwner : menuAdmin;
}

/* ---------- Nama tampil ---------- */

/**
 * Nama orang yang ditampilkan di UI (opname, barang masuk, log, harga, sidebar). Kolom `nama` boleh kosong
 * untuk akun lama, jadi jatuh ke username. Log dan data audit tetap menyimpan id dan username, bukan hasil fungsi ini.
 */
export function namaTampil(pengguna: { nama?: string | null; username: string }): string {
  const nama = pengguna.nama?.trim();
  return nama ? nama : pengguna.username;
}

/** Keterangan peran di sidebar dan halaman 403, misalnya "Owner" atau "Admin Toko Utama". */
export function labelPeran(peran: Peran, namaCabang: string | null): string {
  if (peran === "owner") return "Owner";
  return `Admin ${namaCabang ?? "cabang"}`;
}

/** Label tombol kembali di halaman 403, misalnya "Kasir Toko Utama" atau "Dashboard". */
export function labelBeranda(peran: Peran, namaCabang: string | null): string {
  return peran === "owner" ? "Dashboard" : `Kasir ${namaCabang ?? "cabang"}`;
}
