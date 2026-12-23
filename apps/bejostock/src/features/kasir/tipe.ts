export type BatchHargaKasir = { sisa: number; harga: string };
export type StokCabangLain = { cabangId: number; namaCabang: string; jumlah: number };

export type ProdukKasir = {
  id: number;
  kode: string;
  nama: string;
  merek: string | null;
  ukuran: string | null;
  tipe: "barang" | "jasa";
  stok: number | null;
  stokCabangLain: StokCabangLain[];
  hargaJasa: string | null;
  batch: BatchHargaKasir[];
};

export type BarisKasir = { produkId: number; jumlah: number };
export type DiskonNota = { jenis: "persen" | "nominal"; nilai: string; alasan: string };
export type NotaSusulan = { nomorManual: string; waktuTransaksi: string; alasan: string };

export type InputTransaksi = {
  cabangId?: number;
  metodeBayar: "tunai" | "qris" | "debit";
  perkiraanTotal: string;
  idempotencyKey: string;
  baris: BarisKasir[];
  diskon?: DiskonNota;
  susulan?: NotaSusulan;
};

export type HasilTransaksi = {
  id: number;
  nomor: string;
  total: string;
  subtotal: string;
  diskon: string;
  jumlahBarang: number;
  jumlahJasa: number;
};
