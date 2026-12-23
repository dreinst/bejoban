// Ekspor rekomendasi restock (hasil model terbaru) sebagai CSV. Hanya owner.
import { pantauRute } from "@/lib/api";
import { bolehKelolaForecasting } from "@/features/auth/peran";
import { ambilSesi } from "@/features/auth/sesi";
import { LABEL_PRIORITAS } from "@/features/forecasting/hitung";
import { ambilForecasting } from "@/features/forecasting/query";

function sel(v: string | number | null): string {
  const t = v === null ? "" : String(v);
  // Cegah formula spreadsheet dari isi teks (awalan = + - @).
  const aman = /^[=+\-@]/.test(t) && typeof v === "string" ? `'${t}` : t;
  return /[",\n;]/.test(aman) ? `"${aman.replace(/"/g, '""')}"` : aman;
}

export const GET = pantauRute(async (req: Request) => {
  const sesi = await ambilSesi();
  if (!sesi) return new Response("Sesi berakhir", { status: 401 });
  if (!bolehKelolaForecasting(sesi)) return new Response("Akses ditolak", { status: 403 });

  const cabang = Number(new URL(req.url).searchParams.get("cabang"));
  const data = await ambilForecasting({ produkId: null, cabangId: Number.isInteger(cabang) && cabang > 0 ? cabang : null, rentang: 4 });
  const kolom = ["Produk", "Kategori", "Cabang", "Stok sekarang", "Prediksi 4 minggu", "Saran pesan", "Pesan paling lambat", "Prioritas", "Status"];
  const baris = data.siap
    ? data.rekomendasi.map((r) => [
        r.nama,
        r.kategori,
        r.namaCabang,
        r.stok,
        r.prediksiKebutuhan,
        r.saranJumlah,
        r.saranTanggal,
        LABEL_PRIORITAS[r.prioritas],
        r.status,
      ])
    : [];
  const isi = [kolom, ...baris].map((b) => b.map(sel).join(",")).join("\r\n");
  const nama = data.siap && data.model.contoh ? "rekomendasi-restock-CONTOH.csv" : "rekomendasi-restock.csv";
  return new Response(`﻿${isi}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nama}"`,
      "Cache-Control": "no-store",
    },
  });
});
