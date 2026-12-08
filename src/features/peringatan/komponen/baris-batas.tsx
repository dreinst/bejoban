"use client";

import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BATAS_TERBESAR, galatIsianBatas } from "../skema";
import type { BarisBatasDto } from "../tipe";

type Props = {
  baris: BarisBatasDto;
  /** Isian yang sedang diubah; undefined berarti belum disentuh. */
  isian: string | undefined;
  ubah: (teks: string) => void;
};

function StokPerCabang({ baris }: { baris: BarisBatasDto }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-style-body-s text-fg-muted">
      {baris.stok.map((s) => {
        const sudahMenipis = baris.batas > 0 && s.jumlah <= baris.batas;
        return (
          <li key={s.cabangId}>
            {s.nama}:{" "}
            <span className={cn("font-bold", sudahMenipis ? "text-warning-fg" : "text-fg")}>{s.jumlah} pcs</span>
          </li>
        );
      })}
    </ul>
  );
}

export function BarisBatas({ baris, isian, ubah }: Props) {
  const idGalat = useId();
  const nilai = isian ?? String(baris.batas);
  const galat = isian === undefined ? null : galatIsianBatas(isian);
  const sudahBerubah = isian !== undefined && galat === null && Number(isian) !== baris.batas;

  return (
    <li
      className={cn(
        "grid gap-3 rounded-lg border border-border-default bg-surface p-3 md:grid-cols-[minmax(0,1fr)_auto_9rem] md:items-start",
        sudahBerubah && "border-accent bg-selected",
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-style-body-m-strong">{baris.nama}</span>
        <span className="flex flex-wrap items-center gap-2 text-style-caption text-fg-muted">
          {baris.kode} <Badge variant="outline">{baris.kategori.nama}</Badge>
        </span>
      </div>
      <StokPerCabang baris={baris} />
      <div className="flex flex-col gap-1">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={BATAS_TERBESAR}
          step={1}
          value={nilai}
          onChange={(e) => ubah(e.target.value)}
          aria-label={`Batas minimum ${baris.nama}`}
          aria-invalid={galat !== null}
          aria-describedby={galat ? idGalat : undefined}
          className="h-11"
        />
        {galat ? (
          <p id={idGalat} className="text-style-caption text-error-fg">
            {galat}
          </p>
        ) : null}
      </div>
    </li>
  );
}
