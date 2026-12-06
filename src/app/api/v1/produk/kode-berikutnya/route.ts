import { kodeBerikutnya } from "@/features/produk/server/query";
import { skemaIdKategori } from "@/features/produk/skema";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async (req) => {
  await wajibPeran("admin", "owner");
  const { kategoriId } = validasi(skemaIdKategori, Object.fromEntries(new URL(req.url).searchParams));
  return responsSukses(await kodeBerikutnya(kategoriId));
});
