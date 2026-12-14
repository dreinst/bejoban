import { batalkanTransaksi } from "@/features/kasir/server/aksi";
import { skemaVoidTransaksi } from "@/features/kasir/skema";
import { GalatApi, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const POST = tanganiRute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const sesi = await wajibPeran("admin", "owner");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Nota tidak ditemukan.");
  const input = validasi(skemaVoidTransaksi, await bacaJson(req));
  const { hasil, event } = await batalkanTransaksi(sesi, id, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
