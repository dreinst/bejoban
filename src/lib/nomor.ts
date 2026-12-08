/**
 * Nomor dokumen per jenis, cabang, dan tanggal WIB: BM-BTU-261206-0001.
 * Urutan disimpan di tabel nomor_urut dan diambil di dalam transaksi pemanggil, jadi kalau transaksinya
 * gagal nomornya ikut batal. Jangan memakai COUNT(*) + 1 (bentrok saat dua orang menyimpan bersamaan).
 */
import type { Prisma } from "@/generated/prisma/client";
import { tanggalNomorWIB, tanggalWIB } from "./waktu";

/** BM barang masuk, OP opname (Aira); TRX transaksi, TRF transfer (Susanta). */
export type JenisNomor = "BM" | "OP" | "TRX" | "TRF";

export function formatNomor(jenis: JenisNomor, kodeCabang: string, waktu: Date, urut: number): string {
  return `${jenis}-${kodeCabang}-${tanggalNomorWIB(waktu)}-${String(urut).padStart(4, "0")}`;
}

/** Ambil nomor berikutnya. Wajib dipanggil di dalam `db.$transaction(async (tx) => ...)`. */
export async function ambilNomorBerikut(
  tx: Prisma.TransactionClient,
  jenis: JenisNomor,
  cabangId: number,
  waktu: Date = new Date(),
): Promise<string> {
  const tanggal = tanggalWIB(waktu); // dikirim sebagai teks 'YYYY-MM-DD' supaya tidak bergeser zona waktu
  // Baris (jenis, cabang, tanggal) terkunci sampai transaksi selesai, jadi pemanggil lain menunggu giliran.
  // Hanya baris nomor_urut yang dikunci (FOR UPDATE OF n). Tanpa OF, JOIN ikut mengunci baris cabang secara
  // eksklusif, padahal setiap insert ke buku_stok dan batch_stok butuh kunci baca di baris cabang itu (foreign key).
  // Akibatnya penjualan dan barang masuk di cabang yang sama saling menunggu atau deadlock.
  await tx.$executeRaw`
    INSERT INTO nomor_urut (jenis, cabang_id, tanggal, terakhir)
    VALUES (${jenis}, ${cabangId}, ${tanggal}, 1)
    ON DUPLICATE KEY UPDATE terakhir = terakhir + 1`;
  const baris = await tx.$queryRaw<{ terakhir: number | bigint; kode: string }[]>`
    SELECT n.terakhir, c.kode
    FROM nomor_urut n JOIN cabang c ON c.id = n.cabang_id
    WHERE n.jenis = ${jenis} AND n.cabang_id = ${cabangId} AND n.tanggal = ${tanggal}
    FOR UPDATE OF n`;
  if (!baris.length) throw new Error(`Cabang ${cabangId} tidak ditemukan saat membuat nomor ${jenis}`);
  return formatNomor(jenis, baris[0].kode, waktu, Number(baris[0].terakhir));
}
