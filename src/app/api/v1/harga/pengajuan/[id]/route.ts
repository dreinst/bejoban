import { detailPengajuan } from "@/features/harga/server/query-pengajuan";
import { bacaId, responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

export const GET = tanganiRute(async (_req, { params }: Konteks) => {
  const sesi = await wajibPeran("admin", "owner");
  const id = bacaId((await params).id);
  return responsSukses(await detailPengajuan(sesi, id));
});
