import { daftarTinjauan } from "@/features/harga/server/query-tinjauan";
import { skemaFilterTinjauan } from "@/features/harga/skema";
import { ambilHalaman, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async (req) => {
  await wajibPeran("owner");
  const filter = validasi(skemaFilterTinjauan, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarTinjauan(filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});
