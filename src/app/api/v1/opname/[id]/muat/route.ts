import { muatProduk } from "@/features/opname/server/aksi";
import { skemaMuatProduk } from "@/features/opname/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

export const POST = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin");
  const id = bacaId((await params).id);
  const input = validasi(skemaMuatProduk, await bacaJson(req));
  return responsSukses(await muatProduk(sesi, id, input));
});
