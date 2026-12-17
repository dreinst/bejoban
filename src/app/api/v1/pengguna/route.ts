import { buatPengguna } from "@/features/pengguna/server/aksi";
import { daftarPengguna } from "@/features/pengguna/server/query";
import { skemaPenggunaBaru } from "@/features/pengguna/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async () => {
  const sesi = await wajibPeran("owner");
  return responsSukses(await daftarPengguna(sesi));
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const input = validasi(skemaPenggunaBaru, await bacaJson(req));
  return responsSukses(await buatPengguna(sesi, input), undefined, 201);
});
