import { ubahSatuanMaster } from "@/features/produk/server/aksi-satuan";
import { skemaSatuanMasterUbah } from "@/features/produk/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const PATCH = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaSatuanMasterUbah, await bacaJson(req));
  const { hasil, event } = await ubahSatuanMaster(sesi, id, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
