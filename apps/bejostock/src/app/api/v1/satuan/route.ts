import { buatSatuanMaster } from "@/features/produk/server/aksi-satuan";
import { daftarSatuanMaster } from "@/features/produk/server/query";
import { skemaSatuanMaster } from "@/features/produk/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran, wajibSesi } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async () => {
  await wajibSesi();
  return responsSukses(await daftarSatuanMaster());
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const input = validasi(skemaSatuanMaster, await bacaJson(req));
  const { hasil, event } = await buatSatuanMaster(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
