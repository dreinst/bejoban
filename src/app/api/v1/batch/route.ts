import { daftarBatchHarga } from "@/features/harga/server/query-pengajuan";
import { skemaFilterBatch } from "@/features/harga/skema";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

/** Batch sisa > 0 beserta status harga, untuk form ajukan harga. Admin selalu cabangnya sendiri. */
export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaFilterBatch, Object.fromEntries(new URL(req.url).searchParams));
  return responsSukses(await daftarBatchHarga(sesi, filter));
});
