"use client";

import { formatDistanceToNow } from "date-fns";
import { id as lokalIndonesia } from "date-fns/locale";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { PeringatanDto } from "../tipe";

/** "2 jam yang lalu · 6 Des 2026, 09.14" */
function keteranganWaktu(awalan: string, iso: string): string {
  const relatif = formatDistanceToNow(iso, { addSuffix: true, locale: lokalIndonesia });
  return `${awalan} ${relatif} · ${formatWaktuWIB(iso)}`;
}

function StokCabangLain({ p }: { p: PeringatanDto }) {
  if (p.stokCabangLain.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-style-body-s text-fg-muted">
      {p.stokCabangLain.map((s) => (
        <li key={s.cabangId}>
          Stok {s.nama}: <span className="font-bold text-fg">{s.jumlah} pcs</span>
        </li>
      ))}
    </ul>
  );
}

function AngkaStok({ p }: { p: PeringatanDto }) {
  const sudahHabis = p.jumlah === 0;
  return (
    <p className="text-style-body-m">
      <span className={cn("text-style-h3", sudahHabis ? "text-error-fg" : "text-warning-fg")}>{p.jumlah}</span>
      <span className="text-fg-muted"> pcs · batas {p.batas}</span>
    </p>
  );
}

export function KartuPeringatan({ p, disorot }: { p: PeringatanDto; disorot: boolean }) {
  const sudahDitutup = p.status === "ditutup";
  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 transition-colors duration-700",
        disorot && "border-accent bg-selected",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-style-body-m-strong">{p.produk.nama}</h2>
          <span className="text-style-caption text-fg-muted">{p.produk.kode}</span>
        </div>
        <Badge variant="gelap">{p.cabang.nama}</Badge>
      </div>
      <AngkaStok p={p} />
      <StokCabangLain p={p} />
      <p className="text-style-caption text-fg-muted">
        {sudahDitutup && p.ditutup
          ? keteranganWaktu("Ditutup", p.ditutup)
          : keteranganWaktu("Muncul", p.dibuat)}
      </p>
      {sudahDitutup ? null : (
        <Link
          href={`/barang-masuk/baru?produkId=${p.produk.id}`}
          className={buttonVariants({ variant: "outline", className: "h-11 self-start" })}
        >
          Catat barang masuk
        </Link>
      )}
    </article>
  );
}
