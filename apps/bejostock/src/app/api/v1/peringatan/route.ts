import { daftarPeringatan } from "@/features/peringatan/server/query";
import { skemaFilterPeringatan } from "@/features/peringatan/skema";
import { ambilHalaman, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaFilterPeringatan, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarPeringatan(sesi, filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});
