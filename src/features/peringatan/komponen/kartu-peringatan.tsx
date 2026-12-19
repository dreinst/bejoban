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

/**
 * Stok produk yang sama di cabang lain, satu baris per cabang, dengan status menurut batas cabang itu.
 * Dengan begitu jelas apakah barang bisa diambil dari sana, atau cabang itu juga sedang menipis.
 */
function StokCabangLain({ p }: { p: PeringatanDto }) {
  if (p.stokCabangLain.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 rounded-md bg-surface-subtle px-3 py-2">
      {p.stokCabangLain.map((s) => {
        const status = statusCabang(s.jumlah, s.batas);
        return (
          <li key={s.cabangId} className="flex items-center gap-2 text-style-body-s">
            <span className="min-w-0 flex-1 truncate text-fg-muted">
              Cabang lain · <span className="text-fg">{s.nama}</span>
            </span>
            <span className="text-style-body-m-strong">{s.jumlah} pcs</span>
            <Badge variant={varianBadgeStatus(status)}>{labelStatus(status)}</Badge>
          </li>
        );
      })}
    </ul>
  );
}

/** Nama cabang sebaris dengan angkanya, supaya jelas cabang mana yang menipis. */
function StokCabangIni({ p }: { p: PeringatanDto }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="flex items-center gap-1.5 text-style-body-m-strong">
          <StoreIcon aria-hidden className="size-4 shrink-0 text-fg-muted" />
          {p.cabang.nama}
        </p>
        <AngkaStok jumlah={p.jumlah} batas={p.batas} />
      </div>
      <BarStok jumlah={p.jumlah} batas={p.batas} />
    </div>
  );
}

/** Ikon kecil sebaris dengan nama produk, supaya tidak menyisakan kolom kosong di bawahnya. */
function KepalaKartu({ p, badge }: { p: PeringatanDto; badge: string }) {
  const status = statusCabang(p.jumlah, p.batas);
  return (
    <div className="flex items-start gap-3">
      <IkonStatus status={status} className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 className="text-style-body-m-strong break-words">{p.produk.nama}</h2>
        <p className="text-style-caption text-fg-muted">{p.produk.kode}</p>
      </div>
      <Badge variant={varianBadgeStatus(status)}>{badge}</Badge>
    </div>
  );
}

type PropsKartu = { p: PeringatanDto; disorot: boolean };

function KartuAktif({ p, disorot }: PropsKartu) {
  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 transition-colors duration-700",
        disorot && "border-accent bg-accent-subtle",
      )}
    >
      <KepalaKartu p={p} badge={labelStatus(statusCabang(p.jumlah, p.batas))} />
      <StokCabangIni p={p} />
      <StokCabangLain p={p} />
      {/* ml-auto menjaga tombol tetap di kanan, juga saat turun ke baris baru di kartu yang sempit. */}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border-default pt-3">
        <p className="text-style-caption text-fg-muted">{keteranganWaktu("Muncul", p.dibuat)}</p>
        <Link
          href={`/barang-masuk/baru?produkId=${p.produk.id}`}
          className={buttonVariants({ variant: "default", size: "sm", className: "ml-auto h-11 md:h-9" })}
        >
          <PackagePlusIcon aria-hidden />
          Catat barang masuk
        </Link>
      </div>
    </article>
  );
}

/**
 * Peringatan tertutup saat stok naik di atas batas, tetapi stoknya bisa turun lagi setelahnya. Badge mengikuti
 * stok sekarang, bukan selalu "Aman"; kata "Tertutup" di keterangan waktu sudah menjelaskan statusnya.
 */
function KartuDitutup({ p }: { p: PeringatanDto }) {
  return (
    <article className="flex h-full flex-col gap-2 rounded-lg border border-border-default bg-surface p-4">
      <KepalaKartu p={p} badge={`Stok ${labelStatus(statusCabang(p.jumlah, p.batas)).toLowerCase()}`} />
      <p className="text-style-body-s text-fg-muted">
        {p.cabang.nama}: stok sekarang <span className="font-bold text-fg">{p.jumlah} pcs</span>, batas {p.batas}
      </p>
      <p className="text-style-caption text-fg-muted">
        {p.ditutup ? keteranganWaktu("Tertutup", p.ditutup) : keteranganWaktu("Muncul", p.dibuat)}
      </p>
    </article>
  );
}

export function KartuPeringatan(props: PropsKartu) {
  if (props.p.status === "ditutup") return <KartuDitutup p={props.p} />;
  return <KartuAktif {...props} />;
}
