import type { KodeGalat } from "@/lib/api";

/** Rincian yang boleh disimpan untuk aksi galat_http pada entitas http. */
export type DetailGalatHttp = {
  status: number;
  kode: KodeGalat;
  metode: string;
  jalur: string;
  pesan: string;
  hulu: "layanan-ai" | null;
  durasiMs: number | null;
  jumlah: number;
  idPermintaan: string;
  cabangId: number | null;
};

/** IP hanya untuk membedakan permintaan anonim saat melipat galat. */
export type MasukanGalatHttp = Omit<DetailGalatHttp, "jumlah" | "idPermintaan"> & {
  penggunaId: number | null;
  ip: string | null;
};
