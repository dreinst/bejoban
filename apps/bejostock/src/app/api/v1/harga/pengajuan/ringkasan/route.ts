import { ringkasanPengajuan } from "@/features/harga/server/query-pengajuan";
import { responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

/** PRD menyebut owner; admin juga boleh untuk badge tab /harga, tetapi hanya mendapat angka cabangnya. */
export const GET = tanganiRute(async () => {
  const sesi = await wajibPeran("admin", "owner");
  return responsSukses(await ringkasanPengajuan(sesi));
});
