import { buatProduk } from "@/features/produk/server/aksi-produk";
import { daftarProduk } from "@/features/produk/server/query";
import { skemaFilterProduk, skemaProdukBaru } from "@/features/produk/skema";
import { ambilHalaman, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran, wajibSesi } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async (req) => {
  await wajibSesi();
  const filter = validasi(skemaFilterProduk, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarProduk(filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const input = validasi(skemaProdukBaru, await bacaJson(req));
  const { hasil, event } = await buatProduk(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
