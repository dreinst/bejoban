// Siaran perubahan stok lewat Server-Sent Events. Semua peran yang sudah masuk menerima perubahan kedua cabang,
// karena admin dan owner sama-sama boleh melihat stok lintas cabang. Akun dicek ulang ke database setiap detak;
// kalau dinonaktifkan atau berganti peran dan cabang, koneksi diputus dan sambungan ulang melewati cek sesi dari awal.
import { pantauRute } from "@/lib/api";
import { ambilSesi } from "@/features/auth/sesi";
import { dengarStok } from "@/features/stok/siaran";
import { db } from "@/lib/db";
import { bolehTerima, dengarEvent, ruangSesi } from "@/lib/realtime";

const DETAK_MS = 15_000;

export const GET = pantauRute(async (req: Request) => {
  const sesi = await ambilSesi();
  if (!sesi) {
    return Response.json({ galat: "Sesi berakhir" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const enc = new TextEncoder();
  let bersihkan = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let selesai = false;
      const kirim = (teks: string) => {
        if (selesai) return;
        try {
          controller.enqueue(enc.encode(teks));
        } catch {
          tutup();
        }
      };
      const tutup = () => {
        if (selesai) return;
        selesai = true;
        bersihkan();
        try {
          controller.close();
        } catch {}
      };
      const masihSah = async () => {
        const akun = await db.pengguna
          .findUnique({ where: { id: sesi.uid }, select: { aktif: true, peran: true, cabangId: true } })
          .catch(() => null);
        const cabang = akun?.peran === "owner" ? null : akun?.cabangId;
        return !!akun && akun.aktif && akun.peran === sesi.peran && cabang === sesi.cabangId;
      };

      // retry: jeda sambung ulang bawaan EventSource.
      kirim(`retry: 3000\nevent: detak\ndata: ${Date.now()}\n\n`);
      const berhenti = dengarStok((p) => kirim(`event: stok\ndata: ${JSON.stringify(p)}\n\n`));
      // Event fitur lain (pengajuan, peringatan, opname, ...) dari src/lib/realtime.ts, disaring per ruang sesi.
      const ruang = ruangSesi(sesi);
      const berhentiEvent = dengarEvent((e) => {
        if (!bolehTerima(e.ruang, ruang)) return;
        kirim(`event: aplikasi\ndata: ${JSON.stringify({ nama: e.nama, data: e.data, waktuServer: e.waktuServer })}\n\n`);
      });
      const detak = setInterval(async () => {
        if (await masihSah()) kirim(`event: detak\ndata: ${Date.now()}\n\n`);
        else tutup();
      }, DETAK_MS);
      bersihkan = () => {
        clearInterval(detak);
        berhenti();
        berhentiEvent();
      };
      req.signal.addEventListener("abort", tutup);
    },
    cancel() {
      bersihkan();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});
