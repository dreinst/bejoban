"use client";

import { formatDistanceToNow } from "date-fns";
import { id as lokalIndonesia } from "date-fns/locale";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/rupiah";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { PengajuanRingkasDto } from "../tipe";
import { LABEL_STATUS, LABEL_TIPE, VARIAN_STATUS } from "./label";

function keteranganWaktu(iso: string): string {
  return `${formatDistanceToNow(iso, { addSuffix: true, locale: lokalIndonesia })} · ${formatWaktuWIB(iso)}`;
}

function PerbandinganHarga({ p }: { p: PengajuanRingkasDto }) {
  const sudahNaik = Number(p.hargaBaru) > Number(p.hargaLama);
  return (
    <p className="flex flex-wrap items-center gap-2 text-style-body-m">
      <span className="text-fg-muted line-through decoration-1">{formatRupiah(p.hargaLama)}</span>
      <ArrowRightIcon aria-label="menjadi" className="size-4 text-fg-muted" />
      <span className={cn("text-style-h3", sudahNaik ? "text-fg" : "text-warning-fg")}>{formatRupiah(p.hargaBaru)}</span>
    </p>
  );
}

/** Satu kartu di /harga. Seluruh kartu bisa diklik ke detail. */
export function KartuPengajuan({ p }: { p: PengajuanRingkasDto }) {
  return (
    <Link
      href={`/harga/${p.id}`}
      className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 outline-none transition-colors hover:bg-hover focus-visible:ring-[3px] focus-visible:ring-focus-ring"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-style-body-m-strong">{p.produk.nama}</h2>
          <span className="text-style-caption text-fg-muted">{p.produk.kode}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="gelap">{p.cabang.nama}</Badge>
          <Badge variant={VARIAN_STATUS[p.status]}>{LABEL_STATUS[p.status]}</Badge>
        </div>
      </div>
      <PerbandinganHarga p={p} />
      <p className="text-style-caption text-fg-muted">
        {LABEL_TIPE[p.tipe]} · oleh {p.pengaju.username} · {keteranganWaktu(p.dibuat)}
      </p>
    </Link>
  );
}
