import { ringkasanPeringatan } from "@/features/peringatan/server/query";
import { responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async () => {
  const sesi = await wajibPeran("admin", "owner");
  return responsSukses(await ringkasanPeringatan(sesi));
});
