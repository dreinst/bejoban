/**
 * Logika FIFO murni (tanpa database), dipindahkan dari kasir Bejo Ban. Aturan Harga dan FIFO papan Draf 2:
 * penjualan mengambil batch tertua yang masih bersisa; kalau sisanya kurang, satu item dipecah per batch.
 * Dites di tests/fifo.test.ts.
 */

export class GalatStok extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GalatStok";
  }
}

export type Batch = { id: number; sisa: number; hargaJual: number; tanggalMasuk: Date };
export type Potongan = { batchId: number; jumlah: number; harga: number };

/** Urutan FIFO: tanggal masuk paling lama dulu, lalu id terkecil kalau tanggalnya sama. */
export function urutFifo<T extends Pick<Batch, "id" | "tanggalMasuk">>(batches: T[]): T[] {
  return [...batches].sort((a, b) => a.tanggalMasuk.getTime() - b.tanggalMasuk.getTime() || a.id - b.id);
}

/**
 * Ambil `jumlah` unit dari batch tertua yang masih bersisa. Hasilnya satu potongan per batch yang terpakai,
 * yang nanti menjadi satu baris detail_transaksi masing-masing. Melempar GalatStok kalau stok tidak cukup.
 */
export function pecahFifo(batches: Batch[], jumlah: number): Potongan[] {
  if (!Number.isInteger(jumlah) || jumlah < 1) throw new GalatStok("Jumlah harus bilangan bulat 1 atau lebih");
  const ada = batches.reduce((n, b) => n + Math.max(0, b.sisa), 0);
  if (jumlah > ada) throw new GalatStok(`Stok tidak cukup: tersedia ${ada}, diminta ${jumlah}`);
  const hasil: Potongan[] = [];
  let kurang = jumlah;
  for (const b of urutFifo(batches)) {
    if (kurang === 0) break;
    if (b.sisa <= 0) continue;
    const ambil = Math.min(b.sisa, kurang);
    hasil.push({ batchId: b.id, jumlah: ambil, harga: b.hargaJual });
    kurang -= ambil;
  }
  return hasil;
}

/** Batch yang akan terjual berikutnya (tertua yang masih bersisa), atau null kalau semua habis. */
export function batchTerdepan<T extends Pick<Batch, "id" | "tanggalMasuk" | "sisa">>(batches: T[]): T | null {
  return urutFifo(batches).find((b) => b.sisa > 0) ?? null;
}

/**
 * Invarian stok: stok_cabang.jumlah harus sama dengan total sisa batch, dan sisa tiap batch di antara 0 dan jumlah awal.
 * Hasilnya daftar masalah, kosong kalau benar.
 */
export function cekInvarian(
  label: string,
  stok: number,
  batches: (Pick<Batch, "id" | "sisa"> & { jumlahAwal: number })[],
): string[] {
  const masalah: string[] = [];
  const sisa = batches.reduce((n, b) => n + b.sisa, 0);
  if (sisa !== stok) masalah.push(`${label}: stok ${stok}, jumlah sisa batch ${sisa}`);
  for (const b of batches) {
    if (b.sisa < 0 || b.sisa > b.jumlahAwal) masalah.push(`${label}: batch ${b.id} sisa ${b.sisa} dari ${b.jumlahAwal}`);
  }
  return masalah;
}
