import "server-only";
import { GalatApi, bacaId, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";
import { skemaKeputusan } from "../skema";
import type { Keputusan } from "../tipe";
import { putuskanPengajuan } from "./aksi";

type Konteks = { params: Promise<{ id: string }> };

/** Body opsional: tombol Setujui tanpa catatan boleh mengirim body kosong. JSON rusak tetap 400 FORMAT. */
async function bacaBodyOpsional(req: Request): Promise<unknown> {
  const teks = await req.text();
  if (teks.trim() === "") return {};
  try {
    return JSON.parse(teks);
  } catch {
    throw new GalatApi(400, "FORMAT", "Format data tidak dapat dibaca.");
  }
}

/** Route handler setujui dan tolak sama persis kecuali keputusannya. */
export function ruteKeputusan(keputusan: Keputusan): (req: Request, ctx: Konteks) => Promise<Response> {
  return tanganiRute(async (req, { params }: Konteks) => {
    const sesi = await wajibPeran("owner");
    const id = bacaId((await params).id);
    const input = validasi(skemaKeputusan, await bacaBodyOpsional(req));
    const { hasil, event } = await putuskanPengajuan(sesi, id, keputusan, input);
    kirimSemua(event);
    return responsSukses(hasil);
  });
}
