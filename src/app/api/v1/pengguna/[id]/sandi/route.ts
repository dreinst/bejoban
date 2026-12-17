import { gantiSandiPengguna } from "@/features/pengguna/server/aksi";
import { skemaSandiPengguna } from "@/features/pengguna/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

/** Owner mengatur ulang sandi akun lain. */
export const PUT = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const { sandiBaru } = validasi(skemaSandiPengguna, await bacaJson(req));
  await gantiSandiPengguna(sesi, id, sandiBaru);
  return responsSukses({ id });
});
