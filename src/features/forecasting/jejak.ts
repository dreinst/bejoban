import type { jalankanPembaruan } from "./pembaruan-server";

export function ringkasanPembaruan(hasil: Awaited<ReturnType<typeof jalankanPembaruan>>) {
  return {
    status: hasil.ok ? 200 : hasil.status,
    versi: hasil.ok ? hasil.versi : null,
    jumlahKodeDilewati: hasil.ok ? hasil.jumlahKodeDilewati : null,
  };
}
