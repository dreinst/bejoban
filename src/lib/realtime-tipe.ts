/**
 * Daftar event realtime fitur Aira dan isinya (docs/prd/00-konteks-umum.md bagian 9).
 * Dipakai bersama oleh server (src/lib/realtime.ts) dan klien (src/lib/realtime-klien.ts). Tanpa kode runtime.
 * Uang dikirim sebagai string. Event untuk ruang admin tidak boleh memuat margin.
 */

/** Ruang penerima. Owner menerima "owner"; admin menerima "cabang:<id>"; semua menerima "semua" dan "pengguna:<id>"-nya. */
export type Ruang = "owner" | "semua" | `cabang:${number}` | `pengguna:${number}`;

export type PayloadEvent = {
  /** Dari siaran stok Andrew (buku_stok), bukan dikirim manual. */
  "stok:berubah": { produkId: number; cabangId: number; jumlah: number; sumber: string; waktuServer?: string };
  "barang-masuk:baru": { id: number; nomor: string; cabangId: number; jumlahBaris: number };
  "peringatan:baru": { id: number; produkId: number; nama: string; cabangId: number; jumlah: number; batas: number };
  "peringatan:ditutup": { id: number; produkId: number; cabangId: number };
  "pengajuan:baru": {
    id: number;
    tipe: string;
    produkNama: string;
    cabangId: number;
    hargaLama: string;
    hargaBaru: string;
    pengaju: string;
  };
  "pengajuan:diputuskan": { id: number; status: string; hargaBaru: string };
  "harga:berubah": { batchId: number; produkId: number; hargaJual: string };
  "tinjauan:baru": { id: number; jenis: string; ringkasan: string };
  "opname:dikirim": { id: number; nomor: string; cabangId: number; jumlahSelisih: number };
  "opname:diputuskan": { id: number; nomor: string; status: string };
  "master:berubah": { entitas: "produk" | "kategori" | "satuan"; id: number };
  /** Notifikasi untuk owner setiap admin membuat produk baru. */
  "produk:baru": { id: number; kode: string; nama: string; pembuat: string; cabang: string | null };
};

export type NamaEvent = keyof PayloadEvent;

/** Event yang dikirim lewat papan event (selain stok:berubah). */
export type NamaEventAplikasi = Exclude<NamaEvent, "stok:berubah">;

export type EventRealtime<N extends NamaEventAplikasi = NamaEventAplikasi> = {
  ruang: Ruang | Ruang[];
  nama: N;
  data: PayloadEvent[N];
};

/** Bentuk yang lewat SSE: `event: aplikasi`, data JSON ini. */
export type KirimanAplikasi = { nama: NamaEventAplikasi; data: unknown; waktuServer: string };
