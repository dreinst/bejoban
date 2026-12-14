import { simpanTransaksi } from "@/features/kasir/server/aksi";
import { skemaDaftarTransaksi, skemaTransaksi } from "@/features/kasir/skema";
import { daftarTransaksi } from "@/features/kasir/server/query-transaksi";
import { db } from "@/lib/db";
import { bacaJson, responsSukses, tanganiRute, validasi } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { kirimSemua } from "@/lib/realtime";

export const GET = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const filter = validasi(skemaDaftarTransaksi, Object.fromEntries(new URL(req.url).searchParams));
  const { data, meta } = await daftarTransaksi(db, sesi, filter);
  return responsSukses(data, meta);
});

export const POST = tanganiRute(async (req) => {
  const sesi = await wajibPeran("admin", "owner");
  const input = validasi(skemaTransaksi, await bacaJson(req));
  const { hasil, event } = await simpanTransaksi(sesi, input);
  kirimSemua(event);
  return responsSukses(hasil, undefined, 201);
});
