import { pantauRute, tandaiGalat } from "@/lib/api";
import { createHash, timingSafeEqual } from "node:crypto";
import { ringkasanPembaruan } from "@/features/forecasting/jejak";
import { jalankanPembaruan } from "@/features/forecasting/pembaruan-server";

const ringkas = (nilai: string) => createHash("sha256").update(nilai).digest();

export const POST = pantauRute(async (req: Request) => {
  const kunci = process.env.JADWAL_KUNCI;
  const header = req.headers.get("X-Jadwal-Kunci");
  if (!kunci || !header || !timingSafeEqual(ringkas(header), ringkas(kunci))) {
    return Response.json({ pesan: "Kunci jadwal tidak sah." }, { status: 401 });
  }
  const mulai = performance.now();
  const hasil = await jalankanPembaruan();
  const ringkasan = ringkasanPembaruan(hasil);
  const durasiMs = Math.round(performance.now() - mulai);
  console.log(JSON.stringify({ pemicu: "jadwal", ...ringkasan, durasiMs }));
  const isi = hasil.ok ? hasil : { ok: hasil.ok, pesan: hasil.pesan };
  const respons = Response.json({ ...isi, ...ringkasan }, { status: ringkasan.status });
  return hasil.ok ? respons : tandaiGalat(respons, hasil);
});
