import { ubahKategori } from "@/features/produk/server/aksi-kategori";
import { skemaKategoriUbah } from "@/features/produk/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const PATCH = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaKategoriUbah, await bacaJson(req));
  const { hasil, event } = await ubahKategori(sesi, id, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
