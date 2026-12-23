import { cariProdukKasir } from "@/features/kasir/server/query";
import { skemaCariKasir } from "@/features/kasir/skema";
import { responsSukses, tanganiRute, validasi } from "@/lib/api";
import { cabangAksi, pastikanCabang, wajibPeran } from "@/lib/akses";
import { db } from "@/lib/db";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const parameter = new URL(req.url).searchParams;
  const filter = validasi(skemaCariKasir, {
    ...Object.fromEntries(parameter),
    produkId: parameter.has("produkId") ? parameter.getAll("produkId") : undefined,
    jumlah: parameter.has("jumlah") ? parameter.getAll("jumlah") : undefined,
  });
  if (filter.cabangId !== undefined) pastikanCabang(sesi, filter.cabangId);
  return responsSukses(await cariProdukKasir(db, cabangAksi(sesi, filter.cabangId), filter));
});
