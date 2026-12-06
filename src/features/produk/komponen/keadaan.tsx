import type { ReactNode } from "react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

const BARIS_KERANGKA = 6;

export function KeadaanMemuat({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      {Array.from({ length: BARIS_KERANGKA }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full bg-skeleton" />
      ))}
      <p className="text-style-body-s text-fg-muted">{teks}</p>
    </div>
  );
}

export function KeadaanGalat({ pesan, ulangi }: { pesan: string; ulangi: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Data gagal dimuat</AlertTitle>
      <AlertDescription>{pesan}</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={ulangi}>
          Coba lagi
        </Button>
      </AlertAction>
    </Alert>
  );
}

export function KeadaanKosong({ judul, keterangan, aksi }: { judul: string; keterangan: string; aksi?: ReactNode }) {
  return (
    <Empty className="rounded-lg border border-dashed border-border-default p-6 md:p-12">
      <EmptyHeader>
        <EmptyTitle>{judul}</EmptyTitle>
        <EmptyDescription>{keterangan}</EmptyDescription>
      </EmptyHeader>
      {aksi}
    </Empty>
  );
}

/** Judul halaman mengikuti pola halaman lain: judul, garis oranye, keterangan, dan aksi di kanan. */
export function KepalaHalaman({ judul, keterangan, aksi }: { judul: string; keterangan?: string; aksi?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-style-h1 md:text-style-display">{judul}</h1>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
        {keterangan ? <p className="text-style-body-m text-fg-muted">{keterangan}</p> : null}
      </div>
      {aksi}
    </div>
  );
}
