import { ajukanHarga } from "@/features/harga/server/aksi";
import { daftarPengajuan } from "@/features/harga/server/query-pengajuan";
import { skemaAjukanHarga, skemaFilterPengajuan } from "@/features/harga/skema";
import { ambilHalaman, bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaFilterPengajuan, Object.fromEntries(new URL(req.url).searchParams));
  const halaman = ambilHalaman(req.url);
  const { data, total } = await daftarPengajuan(sesi, filter, halaman);
  return responsSukses(data, { halaman: halaman.halaman, per: halaman.per, total });
});

/** Admin: pengajuan menunggu owner. Owner: harga langsung berlaku. */
export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const input = validasi(skemaAjukanHarga, await bacaJson(req));
  const { hasil, event } = await ajukanHarga(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
