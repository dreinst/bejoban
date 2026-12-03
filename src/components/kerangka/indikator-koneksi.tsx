"use client";

import { Ikon } from "@/components/ikon";
import { cn } from "@/lib/cn";
import { useKoneksiStok } from "@/features/stok/realtime";

/**
 * Pil status koneksi real-time. `gelap` untuk sidebar hitam, terang untuk kepala halaman.
 * `lengkap` menambah keterangan saat terputus ("Data stok bisa sudah berubah").
 */
export function IndikatorKoneksi({ gelap = false, lengkap = false }: { gelap?: boolean; lengkap?: boolean }) {
  const { status } = useKoneksiStok();
  const dasar = "inline-flex h-7 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-full border px-2.5 text-[12px] font-medium leading-4";

  if (status === "aktif") {
    return (
      <span
        role="status"
        className={cn(dasar, gelap ? "border-white/10 bg-white/10 text-gray-300" : "border-border-default bg-surface text-fg")}
      >
        <span aria-hidden className="size-2 rounded-full bg-success-solid ring-2 ring-success-solid/25" />
        Real-time aktif
      </span>
    );
  }
  if (status === "terputus") {
    return (
      <span
        role="status"
        className={cn(dasar, gelap ? "border-white/10 bg-white/10 text-red-200" : "border-error-line bg-error-bg text-error-fg")}
      >
        <span aria-hidden className="size-2 rounded-full bg-error-solid" />
        {lengkap ? "Terputus. Data stok bisa sudah berubah." : "Terputus"}
      </span>
    );
  }
  return (
    <span
      role="status"
      className={cn(dasar, gelap ? "border-white/10 bg-white/10 text-yellow-100" : "border-warning-line bg-warning-bg text-warning-fg")}
    >
      <Ikon nama="muat" className="size-3.5 animate-spin [animation-duration:2s]" />
      {status === "menyambung" ? "Menyambung..." : "Menyambung ulang..."}
    </span>
  );
}
