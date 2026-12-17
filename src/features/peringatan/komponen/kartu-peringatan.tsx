"use client";

import { formatDistanceToNow } from "date-fns";
import { id as lokalIndonesia } from "date-fns/locale";
import { PackagePlusIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { PeringatanDto } from "../tipe";
import { statusCabang } from "@/features/stok/status";
import { AngkaStok, BarStok, IkonStatus, labelStatus, varianBadgeStatus } from "./tingkat";

/** "2 jam yang lalu · 6 Des 2026, 09.14" */
function keteranganWaktu(awalan: string, iso: string): string {
  const relatif = formatDistanceToNow(iso, { addSuffix: true, locale: lokalIndonesia });
  return `${awalan} ${relatif} · ${formatWaktuWIB(iso)}`;
}

/** Cabang lain yang masih punya stok ditonjolkan, karena barangnya bisa dipindah tanpa menunggu pemasok. */
function StokCabangLain({ p }: { p: PeringatanDto }) {
  if (p.stokCabangLain.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {p.stokCabangLain.map((s) => (
        <li key={s.cabangId} className="flex items-center gap-2 text-style-body-s text-fg-muted">
          <StoreIcon aria-hidden className="size-4 shrink-0" />
          <span>
            {s.nama}: <span className={cn("font-bold", s.jumlah > 0 ? "text-success-fg" : "text-fg")}>{s.jumlah} pcs</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function KepalaKartu({ p, tampilkanCabang }: { p: PeringatanDto; tampilkanCabang: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <h2 className="text-style-body-m-strong break-words">{p.produk.nama}</h2>
      <p className="text-style-caption text-fg-muted">
        {p.produk.kode}
        {tampilkanCabang ? ` · ${p.cabang.nama}` : null}
      </p>
    </div>
  );
}

type PropsKartu = { p: PeringatanDto; disorot: boolean; tampilkanCabang: boolean };

function KartuAktif({ p, disorot, tampilkanCabang }: PropsKartu) {
  const status = statusCabang(p.jumlah, p.batas);
  return (
    <article
      className={cn(
        "flex h-full gap-3 rounded-lg border border-border-default bg-surface p-4 transition-colors duration-700",
        disorot && "border-accent bg-accent-subtle",
      )}
    >
      <IkonStatus status={status} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <KepalaKartu p={p} tampilkanCabang={tampilkanCabang} />
          <Badge variant={varianBadgeStatus(status)}>{labelStatus(status)}</Badge>
        </div>
        <div className="flex flex-col gap-1.5">
          <AngkaStok jumlah={p.jumlah} batas={p.batas} />
          <BarStok jumlah={p.jumlah} batas={p.batas} />
        </div>
        <StokCabangLain p={p} />
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3">
          <p className="text-style-caption text-fg-muted">{keteranganWaktu("Muncul", p.dibuat)}</p>
          <Link
            href={`/barang-masuk/baru?produkId=${p.produk.id}`}
            className={buttonVariants({ variant: "default", size: "sm", className: "h-11 md:h-9" })}
          >
            <PackagePlusIcon aria-hidden />
            Catat barang masuk
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Peringatan tertutup saat stok naik di atas batas, tetapi stoknya bisa turun lagi setelahnya. Badge mengikuti
 * stok sekarang, bukan selalu "Aman"; kata "Tertutup" di keterangan waktu sudah menjelaskan statusnya.
 */
function KartuDitutup({ p, tampilkanCabang }: Omit<PropsKartu, "disorot">) {
  const status = statusCabang(p.jumlah, p.batas);
  return (
    <article className="flex h-full gap-3 rounded-lg border border-border-default bg-surface p-4">
      <IkonStatus status={status} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <KepalaKartu p={p} tampilkanCabang={tampilkanCabang} />
          <Badge variant={varianBadgeStatus(status)}>Stok {labelStatus(status).toLowerCase()}</Badge>
        </div>
        <p className="text-style-body-s text-fg-muted">
          Stok sekarang <span className="font-bold text-fg">{p.jumlah} pcs</span>, batas {p.batas}
        </p>
        <p className="text-style-caption text-fg-muted">
          {p.ditutup ? keteranganWaktu("Tertutup", p.ditutup) : keteranganWaktu("Muncul", p.dibuat)}
        </p>
      </div>
    </article>
  );
}

export function KartuPeringatan(props: PropsKartu) {
  if (props.p.status === "ditutup") return <KartuDitutup p={props.p} tampilkanCabang={props.tampilkanCabang} />;
  return <KartuAktif {...props} />;
}
