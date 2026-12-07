import { buatOpname } from "@/features/opname/server/aksi";
import { daftarOpname } from "@/features/opname/server/query";
import { skemaFilterOpname, skemaOpnameBaru } from "@/features/opname/skema";
import { ambilHalaman, bacaJsonOpsional, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaFilterOpname, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarOpname(sesi, filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin");
  validasi(skemaOpnameBaru, await bacaJsonOpsional(req));
  const { hasil, event } = await buatOpname(sesi);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
