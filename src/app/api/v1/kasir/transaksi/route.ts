import { simpanTransaksi } from "@/features/kasir/server/aksi";
import { skemaTransaksi } from "@/features/kasir/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const input = validasi(skemaTransaksi, await bacaJson(req));
  const { hasil, event } = await simpanTransaksi(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
