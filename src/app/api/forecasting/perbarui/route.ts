import { createHash, timingSafeEqual } from "node:crypto";
import { catatPembaruan } from "@/features/forecasting/jejak";
import { jalankanPembaruan } from "@/features/forecasting/pembaruan-server";

const ringkas = (nilai: string) => createHash("sha256").update(nilai).digest();

export async function POST(req: Request) {
  const kunci = process.env.JADWAL_KUNCI;
  const header = req.headers.get("X-Jadwal-Kunci");
  if (!kunci || !header || !timingSafeEqual(ringkas(header), ringkas(kunci))) {
    return Response.json({ pesan: "Kunci jadwal tidak sah." }, { status: 401 });
  }
  const hasil = await jalankanPembaruan();
  await catatPembaruan("jadwal", hasil);
  return Response.json(hasil, { status: hasil.ok ? 200 : hasil.status });
}
