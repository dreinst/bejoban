import { simpanBarangMasuk } from "@/features/barang-masuk/server/aksi";
import { daftarBarangMasuk } from "@/features/barang-masuk/server/query";
import { skemaBarangMasuk, skemaFilterBarangMasuk } from "@/features/barang-masuk/skema";
import { ambilHalaman, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaFilterBarangMasuk, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarBarangMasuk(sesi, filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const input = validasi(skemaBarangMasuk, await bacaJson(req));
  const { hasil, event } = await simpanBarangMasuk(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
