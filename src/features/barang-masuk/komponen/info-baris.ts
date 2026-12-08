import type { PeranHarga } from "../server/hitung";
import { hitungBaris, peringatanLunak, putuskanHargaBatch } from "../server/hitung";
import type { ProdukBaris } from "../hooks";
import type { JenisPemasok } from "../tipe";

/** Nilai mentah form sebelum lolos Joi: kolom angka bisa masih kosong. */
export type BarisForm = {
  produkId?: number;
  satuanId?: number;
  jumlah?: number;
  hargaBeliSatuan?: number;
  hargaJual?: number;
  alasanHarga?: string;
};

export type NilaiForm = {
  cabangId?: number;
  pemasok: string;
  jenisPemasok: JenisPemasok;
  tanggalPesan?: string | null;
  tanggalTerima?: string;
  baris: BarisForm[];
};

export const BARIS_KOSONG: BarisForm = { alasanHarga: "" };

export type InfoBaris = {
  isi: number | null;
  jumlahPcs: number | null;
  hargaBeliPcs: number | null;
  hargaAcuan: number | null;
  hargaBatch: number | null;
  perluPersetujuan: boolean;
  ubahAcuan: boolean;
  peringatan: string[];
};

function angkaSah(nilai: number | undefined): nilai is number {
  return nilai !== undefined && Number.isInteger(nilai) && nilai > 0;
}

function hargaAcuanProduk(produk: ProdukBaris | undefined): number | null {
  if (!produk?.hargaAcuan) return null;
  return Number(produk.hargaAcuan);
}

/** Pratinjau satu baris dengan aturan yang sama seperti server (fungsi murni di server/hitung.ts). */
export function infoBaris(baris: BarisForm, produk: ProdukBaris | undefined, peran: PeranHarga): InfoBaris {
  const hargaAcuan = hargaAcuanProduk(produk);
  const isi = produk?.satuan.find((s) => s.satuanId === baris.satuanId)?.isi ?? null;
  const info: InfoBaris = {
    isi,
    jumlahPcs: null,
    hargaBeliPcs: null,
    hargaAcuan,
    hargaBatch: null,
    perluPersetujuan: false,
    ubahAcuan: false,
    peringatan: [],
  };
  if (isi !== null && angkaSah(baris.jumlah) && angkaSah(baris.hargaBeliSatuan)) {
    const hitung = hitungBaris({ jumlah: baris.jumlah, isi, hargaBeliSatuan: baris.hargaBeliSatuan });
    info.jumlahPcs = hitung.jumlahPcs;
    info.hargaBeliPcs = hitung.hargaBeliPcs;
  }
  if (!produk || !angkaSah(baris.hargaJual)) return info;

  const harga = putuskanHargaBatch({ hargaJual: baris.hargaJual, hargaAcuan, peran });
  info.hargaBatch = harga.hargaBatch;
  info.perluPersetujuan = harga.buatPengajuan;
  info.ubahAcuan = harga.ubahAcuan;
  if (info.hargaBeliPcs !== null) {
    info.peringatan = peringatanLunak({ hargaJual: baris.hargaJual, hargaBeliPcs: info.hargaBeliPcs, hargaAcuan });
  }
  return info;
}
