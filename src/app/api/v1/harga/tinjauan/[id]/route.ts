import { tandaiTinjauan } from "@/features/harga/server/aksi";
import { skemaTandaiTinjauan } from "@/features/harga/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

export const PATCH = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaTandaiTinjauan, await bacaJson(req));
  return responsSukses(await tandaiTinjauan(sesi, id, input));
});
