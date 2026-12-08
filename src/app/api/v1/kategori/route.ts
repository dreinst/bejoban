import { buatKategori } from "@/features/produk/server/aksi-kategori";
import { daftarKategori } from "@/features/produk/server/query";
import { skemaKategoriBaru } from "@/features/produk/skema";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran, wajibSesi } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

/** ?aktif=true|false. Nilai lain diabaikan (semua kategori). */
function bacaFilterAktif(url: string): boolean | undefined {
  const aktif = new URL(url).searchParams.get("aktif");
  if (aktif === "true") return true;
  if (aktif === "false") return false;
  return undefined;
}

export const GET = tanganiRute(async (req) => {
  await wajibSesi();
  return responsSukses(await daftarKategori(bacaFilterAktif(req.url)));
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("owner");
  const input = validasi(skemaKategoriBaru, await bacaJson(req));
  const { hasil, event } = await buatKategori(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
