export type BatchHargaKasir = { sisa: number; harga: string };

export type ProdukKasir = {
  id: number;
  kode: string;
  nama: string;
  merek: string | null;
  ukuran: string | null;
  stok: number;
  batch: BatchHargaKasir[];
};

export type BarisKasir = { produkId: number; jumlah: number };

export type InputTransaksi = {
  cabangId?: number;
  metodeBayar: "tunai" | "qris" | "debit";
  perkiraanTotal: string;
  idempotencyKey: string;
  baris: BarisKasir[];
};

export type HasilTransaksi = {
  id: number;
  nomor: string;
  total: string;
  jumlahBarang: number;
};
