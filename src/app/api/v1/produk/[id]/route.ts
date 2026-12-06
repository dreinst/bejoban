import { ubahProduk } from "@/features/produk/server/aksi-produk";
import { detailProduk } from "@/features/produk/server/query-detail";
import { skemaProdukUbah } from "@/features/produk/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran, wajibSesi } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const GET = tanganiRute(async (_req, { params }: Konteks) => {
  const sesi = await wajibSesi();
  const id = bacaId((await params).id);
  return responsSukses(await detailProduk(id, sesi.peran));
});

export const PATCH = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin", "owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaProdukUbah, await bacaJson(req));
  const { hasil, event } = await ubahProduk(sesi, id, input);
  kirimSemua(event);
  return responsSukses(hasil);
});
