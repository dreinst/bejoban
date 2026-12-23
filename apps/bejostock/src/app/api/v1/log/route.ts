import { wajibPeran } from "@/lib/akses";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { skemaLog } from "@/features/log/skema";
import { bacaLog } from "@/features/log/server/baca";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const filter = validasi(skemaLog, Object.fromEntries(new URL(req.url).searchParams));
  const { baris, meta } = await bacaLog(sesi, filter);
  return responsSukses(baris, meta);
});
