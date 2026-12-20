// Rincian satu produk untuk drawer di halaman Stok lintas cabang. Semua peran yang sudah masuk boleh membaca.
import { pantauRute } from "@/lib/api";
import { ambilSesi } from "@/features/auth/sesi";
import { ambilRincianProduk } from "@/features/stok/query";

export const GET = pantauRute(async (req: Request, ctx: { params: Promise<{ produkId: string }> }) => {
  const tanpaCache = { "Cache-Control": "no-store" };
  if (!(await ambilSesi())) return Response.json({ galat: "Sesi berakhir" }, { status: 401, headers: tanpaCache });

  const id = Number((await ctx.params).produkId);
  if (!Number.isInteger(id) || id < 1) return Response.json({ galat: "Produk tidak valid" }, { status: 400, headers: tanpaCache });
  const minta = Number(new URL(req.url).searchParams.get("mutasi") ?? 10);
  const batas = Number.isInteger(minta) ? Math.min(Math.max(minta, 1), 200) : 10;

  const rincian = await ambilRincianProduk(id, batas);
  if (!rincian) return Response.json({ galat: "Produk tidak ditemukan" }, { status: 404, headers: tanpaCache });
  return Response.json(rincian, { headers: tanpaCache });
});
