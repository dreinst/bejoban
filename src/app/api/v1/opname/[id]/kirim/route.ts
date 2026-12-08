import { kirimOpname } from "@/features/opname/server/aksi";
import { bacaId, responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const POST = tanganiRute(async (_req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin");
  const id = bacaId((await params).id);
  const { hasil, event } = await kirimOpname(sesi, id);
  kirimSemua(event);
  return responsSukses(hasil);
});
