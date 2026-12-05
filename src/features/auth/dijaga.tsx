import { Suspense, type ReactNode } from "react";
import { wajibAkses } from "./sesi";

async function Penjaga({ jalur, children }: { jalur: string; children: ReactNode }) {
  await wajibAkses(jalur);
  return <>{children}</>;
}

export function KerangkaMemuat({ teks = "Memuat..." }: { teks?: string }) {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-8" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded-md bg-skeleton" />
      <div className="h-4 w-full max-w-xl animate-pulse rounded-md bg-skeleton" />
      <div className="h-64 w-full animate-pulse rounded-lg bg-skeleton" />
      <p className="text-style-body-s text-fg-muted">{teks}</p>
    </div>
  );
}

/**
 * Bungkus isi setiap halaman di src/app/(aplikasi). Isi baru dirender sesudah sesi dan peran dicek di server.
 * `jalur` harus sama dengan alamat halaman dan terdaftar di daftarHalaman (src/features/auth/peran.ts).
 *
 *   export default function Halaman() {
 *     return <Dijaga jalur="/kasir"><IsiKasir /></Dijaga>;
 *   }
 */
export function Dijaga({ jalur, children, kerangka }: { jalur: string; children: ReactNode; kerangka?: ReactNode }) {
  return (
    <Suspense fallback={kerangka ?? <KerangkaMemuat />}>
      <Penjaga jalur={jalur}>{children}</Penjaga>
    </Suspense>
  );
}
