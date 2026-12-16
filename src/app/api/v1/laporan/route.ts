import { wajibPeran } from "@/lib/akses";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { skemaLaporan } from "@/features/laporan/skema";
import { bacaLaporan } from "@/features/laporan/server/baca";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const filter = validasi(skemaLaporan, Object.fromEntries(new URL(req.url).searchParams));
  return responsSukses(await bacaLaporan(sesi, filter));
});
