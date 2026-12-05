import "server-only";
import { db } from "@/lib/db";
import { labelTipeMutasi } from "./status";

/**
 * Siaran perubahan stok ke semua layar yang membuka aplikasi (route /api/stok/siaran, Server-Sent Events).
 *
 * Sumbernya tabel buku_stok, bukan panggilan dari tiap fitur. Pemantau membaca baris buku_stok baru setiap 300 ms
 * selama ada pendengar, dan langsung saat `periksaStokSekarang()` dipanggil sesudah transaksi tersimpan. Jadi:
 * - kasir, barang masuk, opname, dan transfer otomatis tersiar asal menulis buku_stok (lewat src/features/stok/mutasi.ts);
 * - perubahan dari proses lain (skrip, proses Node kedua) tetap sampai, paling lambat sekitar 0,3 detik ditambah waktu muat ulang data.
 *
 * Catatan keputusan: papan Draf 2 menyebut Socket.IO. SSE dipilih karena satu arah sudah cukup untuk stok, tidak butuh
 * paket dan server tambahan, dan berjalan di `next start` biasa. Tetap butuh server yang hidup terus (VPS), bukan serverless.
 */

export type PeristiwaStok = {
  produkId: number;
  cabangId: number;
  perubahan: number;
  saldoAkhir: number;
  tipe: string;
  refId: string | null;
  pesan: string;
};

type Pendengar = (p: PeristiwaStok) => void;

type Keadaan = {
  pendengar: Set<Pendengar>;
  terakhirId: number | null;
  timer: ReturnType<typeof setInterval> | null;
  sedangCek: boolean;
  cekLagi: boolean;
};

// Kueri per jeda hanya membaca baris baru lewat indeks primer, jadi murah. Target Figma: sinkron < 500 ms.
const JEDA_MS = 300;
const g = globalThis as unknown as { __siaranStok?: Keadaan };
const k = (g.__siaranStok ??= { pendengar: new Set(), terakhirId: null, timer: null, sedangCek: false, cekLagi: false });

async function cek(): Promise<void> {
  if (k.sedangCek) {
    k.cekLagi = true;
    return;
  }
  k.sedangCek = true;
  try {
    if (k.terakhirId === null) {
      const maks = await db.bukuStok.aggregate({ _max: { id: true } });
      k.terakhirId = maks._max.id ?? 0;
      return;
    }
    const baris = await db.bukuStok.findMany({
      where: { id: { gt: k.terakhirId } },
      orderBy: { id: "asc" },
      take: 500,
      select: {
        id: true,
        produkId: true,
        cabangId: true,
        tipe: true,
        perubahan: true,
        saldoAkhir: true,
        refId: true,
        produk: { select: { nama: true } },
        cabang: { select: { nama: true } },
      },
    });
    if (!baris.length) return;
    k.terakhirId = baris[baris.length - 1].id;

    // Satu penjualan bisa menulis beberapa baris (satu per batch FIFO). Gabungkan per dokumen, produk, dan cabang.
    const gabung = new Map<string, PeristiwaStok & { nama: string; namaCabang: string }>();
    for (const b of baris) {
      const kunci = `${b.tipe}|${b.refId ?? b.id}|${b.produkId}|${b.cabangId}`;
      const ada = gabung.get(kunci);
      if (ada) {
        ada.perubahan += b.perubahan;
        ada.saldoAkhir = b.saldoAkhir;
      } else {
        gabung.set(kunci, {
          produkId: b.produkId,
          cabangId: b.cabangId,
          perubahan: b.perubahan,
          saldoAkhir: b.saldoAkhir,
          tipe: b.tipe,
          refId: b.refId,
          pesan: "",
          nama: b.produk.nama,
          namaCabang: b.cabang.nama,
        });
      }
    }
    for (const { nama, namaCabang, ...p } of gabung.values()) {
      const arah = p.perubahan < 0 ? "berkurang" : "bertambah";
      p.pesan = `Stok ${nama} ${arah} ${Math.abs(p.perubahan)} di ${namaCabang} (${labelTipeMutasi(p.tipe)}).`;
      for (const fn of k.pendengar) {
        try {
          fn(p);
        } catch (e) {
          console.error("Pendengar siaran stok gagal", e);
        }
      }
    }
  } catch (e) {
    console.error("Pemantau buku_stok gagal membaca", e);
  } finally {
    k.sedangCek = false;
    if (k.cekLagi) {
      k.cekLagi = false;
      void cek();
    }
  }
}

/** Panggil sesudah transaksi yang menulis buku_stok tersimpan, supaya layar lain langsung diperbarui. */
export function periksaStokSekarang(): void {
  if (k.pendengar.size) void cek();
}

export function dengarStok(fn: Pendengar): () => void {
  k.pendengar.add(fn);
  if (!k.timer) {
    void cek();
    k.timer = setInterval(() => void cek(), JEDA_MS);
  }
  return () => {
    k.pendengar.delete(fn);
    if (!k.pendengar.size && k.timer) {
      clearInterval(k.timer);
      k.timer = null;
      // Mulai dari baris terbaru lagi saat ada pendengar baru, jangan menyiarkan ulang riwayat yang terlewat.
      k.terakhirId = null;
    }
  };
}
