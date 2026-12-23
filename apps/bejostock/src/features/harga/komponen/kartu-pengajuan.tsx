"use client";

import { formatDistanceToNow } from "date-fns";
import { id as lokalIndonesia } from "date-fns/locale";
import { ArrowRightIcon, ChevronRightIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { formatRupiah } from "@/lib/rupiah";
import type { PengajuanRingkasDto } from "../tipe";
import { ChipSelisih } from "./chip-selisih";
import { LABEL_TIPE } from "./label";

function relatif(iso: string): string {
  return formatDistanceToNow(iso, { addSuffix: true, locale: lokalIndonesia });
}

/** Yang menunggu menyebut kapan diajukan; yang sudah diputuskan menyebut kapan diputuskan. */
function teksWaktu(p: PengajuanRingkasDto): string {
  if (p.diputuskan) return `Diputuskan ${relatif(p.diputuskan)} · diajukan ${p.pengaju.username}`;
  return `Diajukan ${p.pengaju.username} · ${relatif(p.dibuat)}`;
}

/**
 * Satu kartu di /harga; seluruh kartu menuju detail, tempat owner melihat margin sebelum memutuskan.
 * Status tidak ditulis di kartu karena tab sudah memisahkannya.
 */
export function KartuPengajuan({ p }: { p: PengajuanRingkasDto }) {
  return (
    <Link
      href={`/harga/${p.id}`}
      className="group flex h-full flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 outline-none transition-colors hover:border-border-input hover:bg-hover focus-visible:ring-[3px] focus-visible:ring-focus-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-style-body-m-strong break-words">{p.produk.nama}</h2>
          <p className="flex flex-wrap items-center gap-x-1.5 text-style-caption text-fg-muted">
            {p.produk.kode}
            <span aria-hidden>·</span>
            <StoreIcon aria-hidden className="size-4" />
            {p.cabang.nama}
          </p>
        </div>
        <ChipSelisih hargaLama={p.hargaLama} hargaBaru={p.hargaBaru} />
      </div>
      <p className="flex flex-wrap items-center gap-x-2">
        <span className="text-style-body-m text-fg-muted line-through decoration-1">{formatRupiah(p.hargaLama)}</span>
        <ArrowRightIcon aria-label="menjadi" className="size-4 text-fg-muted" />
        <span className="text-style-angka-total">{formatRupiah(p.hargaBaru)}</span>
      </p>
      <div className="mt-auto flex items-center gap-2 border-t border-border-default pt-3 text-style-caption text-fg-muted">
        <span className="min-w-0 flex-1">
          {LABEL_TIPE[p.tipe]} · {teksWaktu(p)}
        </span>
        <span className="flex shrink-0 items-center text-fg group-hover:underline">
          Detail
          <ChevronRightIcon aria-hidden className="size-4" />
        </span>
      </div>
    </Link>
  );
}
