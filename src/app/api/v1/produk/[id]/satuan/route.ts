import { simpanSatuanProduk } from "@/features/produk/server/aksi-satuan";
import { satuanProduk } from "@/features/produk/server/query";
import { skemaSatuanProduk } from "@/features/produk/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran, wajibSesi } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

type Konteks = { params: Promise<{ id: string }> };

export const GET = tanganiRute(async (_req, { params }: Konteks) => {
  await wajibSesi();
  const id = bacaId((await params).id);
  return responsSukses(await satuanProduk(id));
});

export const PUT = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin", "owner");
  const id = bacaId((await params).id);
  const daftar = validasi(skemaSatuanProduk, await bacaJson(req));
  const { hasil, event } = await simpanSatuanProduk(sesi, id, daftar);
  kirimSemua(event);
  return responsSukses(hasil);
});
