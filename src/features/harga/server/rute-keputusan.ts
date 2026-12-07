import "server-only";
import { bacaId, bacaJsonOpsional, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";
import { skemaKeputusan } from "../skema";
import type { Keputusan } from "../tipe";
import { putuskanPengajuan } from "./aksi";

type Konteks = { params: Promise<{ id: string }> };

/** Route handler setujui dan tolak sama persis kecuali keputusannya. */
export function ruteKeputusan(keputusan: Keputusan): (req: Request, ctx: Konteks) => Promise<Response> {
  return tanganiRute(async (req, { params }: Konteks) => {
    const sesi = await wajibPeran("owner");
    const id = bacaId((await params).id);
    const input = validasi(skemaKeputusan, await bacaJsonOpsional(req));
    const { hasil, event } = await putuskanPengajuan(sesi, id, keputusan, input);
    kirimSemua(event);
    return responsSukses(hasil);
  });
}
