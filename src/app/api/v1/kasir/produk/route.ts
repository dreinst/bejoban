import { cariProdukKasir } from "@/features/kasir/server/query";
import { skemaCariKasir } from "@/features/kasir/skema";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { cabangAksi, pastikanCabang, wajibPeran } from "@/lib/akses";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaCariKasir, Object.fromEntries(new URL(req.url).searchParams));
  if (filter.cabangId !== undefined) pastikanCabang(sesi, filter.cabangId);
  return responsSukses(await cariProdukKasir(cabangAksi(sesi, filter.cabangId), filter.q, filter.pada ? new Date(filter.pada) : undefined));
});
