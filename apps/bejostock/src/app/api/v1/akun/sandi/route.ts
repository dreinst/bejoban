import { gantiSandiSendiri } from "@/features/pengguna/server/aksi";
import { skemaSandiSendiri } from "@/features/pengguna/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibSesi } from "@/lib/akses";

/** Ganti sandi sendiri untuk semua peran. Wajib menyertakan sandi lama. */
export const PUT = tanganiRute(async (req) => {
  const sesi = await wajibSesi();
  const input = validasi(skemaSandiSendiri, await bacaJson(req));
  await gantiSandiSendiri(sesi, input);
  return responsSukses({ id: sesi.uid });
});
