import { wajibPeran } from "@/lib/akses";
import { tanganiRute, validasi } from "@/lib/api";
import { db } from "@/lib/db";
import { skemaEksporKasir } from "@/features/kasir/skema";
import { eksporPenjualan } from "@/features/kasir/server/query-ekspor";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaEksporKasir, Object.fromEntries(new URL(req.url).searchParams));
  const csv = await eksporPenjualan(db, sesi, filter);
  return new Response(csv, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="penjualan-${filter.dari}-${filter.sampai}.csv"`,
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
  } });
});
