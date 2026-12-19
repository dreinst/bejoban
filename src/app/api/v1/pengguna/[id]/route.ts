import { ubahPengguna } from "@/features/pengguna/server/aksi";
import { skemaPenggunaUbah } from "@/features/pengguna/skema";
import { bacaId, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

type Konteks = { params: Promise<{ id: string }> };

/** Ubah nama, peran, cabang, atau status aktif. */
export const PATCH = tanganiRute(async (req, { params }: Konteks) => {
  const sesi = await wajibPeran("owner");
  const id = bacaId((await params).id);
  const input = validasi(skemaPenggunaUbah, await bacaJson(req));
  return responsSukses(await ubahPengguna(sesi, id, input));
});
