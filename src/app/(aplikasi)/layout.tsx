import { Suspense, type ReactNode } from "react";
import { Sidebar } from "@/components/kerangka/sidebar";
import { PenyediaKlien } from "@/components/penyedia-klien";
import { keluar } from "@/features/auth/aksi";
import { menuPeran, namaTampil } from "@/features/auth/peran";
import { wajibSesi } from "@/features/auth/sesi";
import { NotifikasiProdukBaru } from "@/features/produk/komponen/notifikasi-produk-baru";
import { PenyambungRealtime } from "@/features/stok/realtime";
import { db } from "@/lib/db";

// Kerangka semua halaman sesudah masuk: sidebar per peran (Figma "Perbandingan sidebar") dan koneksi real-time.
export default function TataLetakAplikasi({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<KerangkaKosong />}>
      <Kerangka>{children}</Kerangka>
    </Suspense>
  );
}

async function Kerangka({ children }: { children: ReactNode }) {
  const sesi = await wajibSesi();
  const { nama, keterangan } = namaTampil(sesi.peran, sesi.namaCabang);
  const jumlahPengajuan =
    sesi.peran === "owner" ? await db.pengajuanHarga.count({ where: { status: "menunggu" } }) : 0;
  return (
    <PenyediaKlien>
      <div className="min-h-dvh lg:flex">
        <PenyambungRealtime />
        {sesi.peran === "owner" ? <NotifikasiProdukBaru /> : null}
        <Sidebar
          menu={menuPeran(sesi.peran)}
          nama={nama}
          keterangan={keterangan}
          jumlahPengajuan={jumlahPengajuan}
          keluar={keluar}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </PenyediaKlien>
  );
}

function KerangkaKosong() {
  return (
    <div className="min-h-dvh lg:flex" aria-busy="true">
      <div className="hidden h-dvh w-60 shrink-0 bg-sidebar lg:block" />
      <div className="h-14 bg-sidebar lg:hidden" />
      <div className="flex-1 p-4 md:p-8">
        <div className="h-8 w-56 animate-pulse rounded-md bg-skeleton" />
      </div>
    </div>
  );
}
