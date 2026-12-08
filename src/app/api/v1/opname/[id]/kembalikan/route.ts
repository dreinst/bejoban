import { kembalikanOpname } from "@/features/opname/server/aksi";
import { skemaKembalikan } from "@/features/opname/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const POST = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaKembalikan, await bacaJson(req));
  const { hasil, event } = await kembalikanOpname(sesi, id, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
