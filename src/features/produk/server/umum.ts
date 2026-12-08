import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { GalatApi } from "@/lib/api";
import type { EventRealtime } from "@/lib/realtime";

export type Tx = Prisma.TransactionClient;

/** Aksi mengembalikan hasil dan event; route handler mengirim event setelah transaksi commit. */
export type HasilAksi<T> = { hasil: T; event: EventRealtime[] };

type EntitasMaster = "produk" | "kategori" | "satuan";

export function eventMaster(entitas: EntitasMaster, id: number): EventRealtime<"master:berubah"> {
  return { ruang: "semua", nama: "master:berubah", data: { entitas, id } };
}

/**
 * Catat log aktivitas di dalam transaksi yang sama dengan perubahan datanya, supaya log tidak tertulis
 * untuk perubahan yang batal (catatAktivitas milik auth memakai koneksi di luar transaksi).
 */
export async function catatLogTx(
  tx: Tx,
  penggunaId: number,
  aksi: string,
  entitas: string,
  detail: Prisma.InputJsonObject,
): Promise<void> {
  await tx.logAktivitas.create({ data: { penggunaId, aksi, entitas, detail } });
}

export function tidakDitemukan(apa: string): GalatApi {
  return new GalatApi(404, "TIDAK_DITEMUKAN", `${apa} tidak ditemukan.`);
}

export function galatValidasi(field: string, pesan: string): GalatApi {
  return new GalatApi(422, "VALIDASI", pesan, { [field]: pesan });
}

/** Teks opsional dari form: string kosong disimpan sebagai null. */
export function kosongKeNull(nilai: string | null | undefined): string | null | undefined {
  if (nilai === "") return null;
  return nilai;
}
