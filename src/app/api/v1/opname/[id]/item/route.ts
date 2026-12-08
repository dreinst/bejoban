import { simpanItem } from "@/features/opname/server/aksi";
import { skemaSimpanItem } from "@/features/opname/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

export const PUT = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin");
  const id = bacaId((await params).id);
  const input = validasi(skemaSimpanItem, await bacaJson(req));
  return responsSukses(await simpanItem(sesi, id, input));
});
