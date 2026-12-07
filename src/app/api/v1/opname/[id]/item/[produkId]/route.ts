import { hapusItem } from "@/features/opname/server/aksi";
import { bacaId, responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string; produkId: string }> };

export const DELETE = tanganiRute(async (_req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin");
  const nilai = await params;
  const id = bacaId(nilai.id);
  const produkId = bacaId(nilai.produkId);
  await hapusItem(sesi, id, produkId);
  return responsSukses({ produkId });
});
