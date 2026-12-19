"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BellIcon, CircleCheckIcon, PackagePlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { pesanGalat } from "@/lib/api-klien";
import { useEventRealtime, useSaatTersambungUlang } from "@/lib/realtime-klien";
import { cn } from "@/lib/utils";
import { kunci, useDaftarPeringatan, useRingkasanPeringatan } from "../hooks";
import type { PeringatanDto, RingkasanPeringatanDto } from "../tipe";
import { statusCabang } from "@/features/stok/status";
import { AngkaStok, BarStok, IkonStatus } from "./tingkat";

/** Angka di atas ini ditampilkan "99+" supaya lencana tidak melebar. */
const ANGKA_LENCANA_TERBESAR = 99;
/** Popover hanya pratinjau; daftar lengkap ada di /peringatan. */
const JUMLAH_PRATINJAU = 4;
const BARIS_KERANGKA = 3;

function teksLencana(jumlah: number): string {
  if (jumlah > ANGKA_LENCANA_TERBESAR) return `${ANGKA_LENCANA_TERBESAR}+`;
  return String(jumlah);
}

function teksRingkasan(ringkasan: RingkasanPeringatanDto | undefined): string {
  if (!ringkasan || ringkasan.totalAktif === 0) return "Semua stok di atas batas minimum.";
  const menipis = ringkasan.totalAktif - ringkasan.totalHabis;
  const bagian: string[] = [];
  if (ringkasan.totalHabis > 0) bagian.push(`${ringkasan.totalHabis} habis`);
  if (menipis > 0) bagian.push(`${menipis} menipis`);
  return bagian.join(" · ");
}

function BarisPratinjau(props: { p: PeringatanDto; tampilkanCabang: boolean; tutup: () => void }) {
  const { p } = props;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <IkonStatus status={statusCabang(p.jumlah, p.batas)} className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate text-style-body-m-strong">{p.produk.nama}</p>
        {props.tampilkanCabang ? <p className="text-style-caption text-fg-muted">{p.cabang.nama}</p> : null}
        <AngkaStok jumlah={p.jumlah} batas={p.batas} />
        <BarStok jumlah={p.jumlah} batas={p.batas} />
      </div>
      <Link
        href={`/barang-masuk/baru?produkId=${p.produk.id}`}
        onClick={props.tutup}
        aria-label={`Catat barang masuk ${p.produk.nama}`}
        title="Catat barang masuk"
        className={buttonVariants({ variant: "default", size: "icon", className: "size-11" })}
      >
        <PackagePlusIcon aria-hidden />
      </Link>
    </li>
  );
}

function IsiPratinjau(props: { terbuka: boolean; tampilkanCabang: boolean; tutup: () => void }) {
  const daftar = useDaftarPeringatan(
    { status: "aktif", halaman: 1, per: JUMLAH_PRATINJAU },
    { aktif: props.terbuka },
  );
  if (daftar.isPending) {
    return (
      <div className="flex flex-col gap-3 p-4" aria-busy="true">
        {Array.from({ length: BARIS_KERANGKA }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full bg-skeleton" />
        ))}
      </div>
    );
  }
  if (daftar.isError) {
    return (
      <div className="flex flex-col items-start gap-2 p-4">
        <p className="text-style-body-s text-fg-danger">{pesanGalat(daftar.error)}</p>
        <Button variant="outline" size="sm" onClick={() => daftar.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  }
  if (daftar.data.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
        <CircleCheckIcon aria-hidden className="size-8 text-success-fg" />
        <p className="text-style-body-m-strong">Semua stok aman</p>
      </div>
    );
  }
  const sisa = (daftar.data.meta?.total ?? 0) - daftar.data.data.length;
  return (
    <>
      <ul className="max-h-[60dvh] divide-y divide-border-default overflow-y-auto">
        {daftar.data.data.map((p) => (
          <BarisPratinjau key={p.id} p={p} tampilkanCabang={props.tampilkanCabang} tutup={props.tutup} />
        ))}
      </ul>
      {sisa > 0 ? (
        <p className="border-t border-border-default px-4 py-2 text-center text-style-caption text-fg-muted">
          dan {sisa} peringatan lainnya
        </p>
      ) : null}
    </>
  );
}

/**
 * Ikon lonceng dengan jumlah peringatan aktif, untuk navigasi bersama. Klik membuka pratinjau peringatan
 * paling gawat tanpa meninggalkan halaman. Gaya tombolnya untuk latar gelap sidebar.
 */
export function LoncengPeringatan({ className }: { className?: string }) {
  const [terbuka, setTerbuka] = useState(false);
  const ringkasan = useRingkasanPeringatan();
  const jumlah = ringkasan.data?.totalAktif ?? 0;
  // Admin hanya mendapat cabangnya di ringkasan, jadi nama cabang hanya perlu ditulis untuk owner.
  const tampilkanCabang = (ringkasan.data?.perCabang.length ?? 0) > 1;
  const label = jumlah > 0 ? `Peringatan stok, ${jumlah} aktif` : "Peringatan stok, tidak ada yang aktif";
  const tutup = () => setTerbuka(false);
  // Saat dibuka daftar masih dimuat, sehingga elemen pertama yang bisa difokus adalah "Lihat semua" di paling
  // bawah. Fokus diarahkan ke kepala popover supaya pembaca layar dan tombol Tab mulai dari atas.
  const kepala = useRef<HTMLDivElement>(null);

  return (
    <Popover open={terbuka} onOpenChange={setTerbuka}>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          "relative grid size-11 place-items-center rounded-lg text-paper outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-focus-ring data-popup-open:bg-white/10",
          className,
        )}
      >
        <BellIcon aria-hidden className="size-6" />
        {jumlah > 0 ? (
          <span
            aria-hidden
            className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1 text-sm leading-none font-bold text-on-accent ring-2 ring-sidebar"
          >
            {teksLencana(jumlah)}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        initialFocus={kepala}
        className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <div ref={kepala} tabIndex={-1} className="flex flex-col gap-0.5 border-b border-border-default px-4 py-3 outline-none">
          <PopoverTitle className="text-style-h3">Peringatan stok</PopoverTitle>
          <PopoverDescription className="text-style-body-s text-fg-muted">{teksRingkasan(ringkasan.data)}</PopoverDescription>
        </div>
        <IsiPratinjau terbuka={terbuka} tampilkanCabang={tampilkanCabang} tutup={tutup} />
        <div className="border-t border-border-default p-2">
          <Link
            href="/peringatan"
            onClick={tutup}
            className={buttonVariants({ variant: "ghost", className: "h-11 w-full" })}
          >
            {jumlah > 0 ? `Lihat semua peringatan (${jumlah})` : "Lihat semua peringatan"}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Dipasang sekali di kerangka aplikasi (bukan di tiap lonceng, karena lonceng tampil dua kali untuk desktop
 * dan HP): memunculkan toast saat peringatan baru dan menjaga jumlah dan pratinjau di lonceng tetap baru.
 */
export function PemberitahuanPeringatan(): null {
  const queryClient = useQueryClient();
  const router = useRouter();
  const ringkasan = useRingkasanPeringatan();
  const segarkan = () => queryClient.invalidateQueries({ queryKey: kunci.peringatan });

  useEventRealtime("peringatan:baru", (data) => {
    const cabang = ringkasan.data?.perCabang.find((c) => c.cabangId === data.cabangId);
    const tempat = cabang ? ` di ${cabang.nama}` : "";
    const judul = data.jumlah === 0 ? "Stok habis" : "Stok menipis";
    toast.add({
      title: judul,
      description: `Stok ${data.nama}${tempat} tinggal ${data.jumlah}`,
      type: "warning",
      actionProps: { children: "Lihat", onClick: () => router.push("/peringatan") },
    });
    segarkan();
  });
  useEventRealtime("peringatan:ditutup", segarkan);
  // Stok yang berubah bisa memindahkan peringatan dari menipis ke habis tanpa event peringatan baru.
  useEventRealtime("stok:berubah", segarkan);
  useSaatTersambungUlang(segarkan);
  return null;
}
