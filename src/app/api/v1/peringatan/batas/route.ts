import { simpanBatasMinimum } from "@/features/peringatan/server/aksi";
import { daftarBatas } from "@/features/peringatan/server/query";
import { skemaBatasMinimum } from "@/features/peringatan/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async () => {
  await wajibPeran("owner");
  return responsSukses(await daftarBatas());
});

export const PUT = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const input = validasi(skemaBatasMinimum, await bacaJson(req));
  const { hasil, event } = await simpanBatasMinimum(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
