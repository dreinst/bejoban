import { ringkasanTinjauan } from "@/features/harga/server/query-tinjauan";
import { responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async () => {
  await wajibPeran("owner");
  return responsSukses(await ringkasanTinjauan());
});
