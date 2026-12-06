"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BellIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import { kunci, useRingkasanPeringatan } from "../hooks";

/** Angka di atas ini ditampilkan "99+" supaya lencana tidak melebar. */
const ANGKA_LENCANA_TERBESAR = 99;

function teksLencana(jumlah: number): string {
  if (jumlah > ANGKA_LENCANA_TERBESAR) return `${ANGKA_LENCANA_TERBESAR}+`;
  return String(jumlah);
}

/**
 * Ikon lonceng dengan jumlah peringatan aktif, untuk navigasi bersama. Klik membuka /peringatan.
 * Gayanya untuk latar gelap sidebar.
 */
export function LoncengPeringatan({ className }: { className?: string }) {
  const ringkasan = useRingkasanPeringatan();
  const jumlah = ringkasan.data?.totalAktif ?? 0;
  const label = jumlah > 0 ? `Peringatan stok, ${jumlah} aktif` : "Peringatan stok, tidak ada yang aktif";
  return (
    <Link
      href="/peringatan"
      aria-label={label}
      className={cn("relative grid size-11 place-items-center rounded-lg text-paper hover:bg-white/10", className)}
    >
      <BellIcon aria-hidden className="size-5" />
      {jumlah > 0 ? (
        <span
          aria-hidden
          className="absolute right-0.5 top-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1 text-sm leading-none font-bold text-on-accent"
        >
          {teksLencana(jumlah)}
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Dipasang sekali di kerangka aplikasi (bukan di tiap lonceng, karena lonceng tampil dua kali untuk desktop
 * dan HP): memunculkan toast saat peringatan baru dan menjaga jumlah di lonceng tetap baru.
 */
export function PemberitahuanPeringatan(): null {
  const queryClient = useQueryClient();
  const ringkasan = useRingkasanPeringatan();
  const segarkanRingkasan = () => queryClient.invalidateQueries({ queryKey: kunci.ringkasan });

  useEventRealtime("peringatan:baru", (data) => {
    const cabang = ringkasan.data?.perCabang.find((c) => c.cabangId === data.cabangId);
    const tempat = cabang ? ` di ${cabang.nama}` : "";
    toast.add({ title: "Stok menipis", description: `Stok ${data.nama}${tempat} tinggal ${data.jumlah}`, type: "warning" });
    segarkanRingkasan();
  });
  useEventRealtime("peringatan:ditutup", segarkanRingkasan);
  useSaatTersambungUlang(segarkanRingkasan);
  return null;
}
