import { detailTransaksi } from "@/features/kasir/server/query-transaksi";
import { GalatApi, responsSukses, tanganiRute } from "@/lib/api";
import { wajibPeran } from "@/lib/akses";
import { db } from "@/lib/db";

export const GET = tanganiRute(async (_req, { params }: { params: Promise<{ id: string }> }) => {
  const sesi = await wajibPeran("admin", "owner");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Nota tidak ditemukan.");
  const nota = await detailTransaksi(db, sesi, id);
  if (!nota) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Nota tidak ditemukan.");
  return responsSukses(nota);
});
