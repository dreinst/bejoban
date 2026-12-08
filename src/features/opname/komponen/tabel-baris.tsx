import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LABEL_ALASAN, teksSelisih, warnaSelisih } from "../label";
import type { BarisOpnameDto } from "../tipe";

const KOLOM_BIASA = "md:grid md:grid-cols-[minmax(0,2fr)_5rem_5rem_5rem_8rem_minmax(0,1.5fr)] md:gap-3";
const KOLOM_FINAL = "md:grid md:grid-cols-[minmax(0,2fr)_5rem_5rem_5rem_6rem_5rem_8rem_minmax(0,1.5fr)] md:gap-3";

function Angka({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <p className="flex justify-between text-style-body-m md:block md:text-right">
      <span className="text-fg-muted md:hidden">{label}</span>
      <span className={className}>{children}</span>
    </p>
  );
}

function BarisBaca({ b, sudahFinal }: { b: BarisOpnameDto; sudahFinal: boolean }) {
  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 md:items-center md:rounded-none md:border-0 md:border-b md:px-2 md:py-3",
        sudahFinal ? KOLOM_FINAL : KOLOM_BIASA,
      )}
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-style-body-m-strong">{b.nama}</span>
        <span className="text-style-caption text-fg-muted">
          {b.kode} · {b.kategori}
        </span>
      </div>
      <Angka label="Stok sistem">{b.stokSistem}</Angka>
      <Angka label="Stok fisik">{b.stokFisik}</Angka>
      <Angka label="Selisih" className={cn("font-bold", warnaSelisih(b.selisih))}>
        {teksSelisih(b.selisih)}
      </Angka>
      {sudahFinal ? <Angka label="Sebelum koreksi">{b.stokSebelumKoreksi ?? "-"}</Angka> : null}
      {sudahFinal ? <Angka label="Stok akhir">{b.stokAkhir ?? "-"}</Angka> : null}
      <p className="text-style-body-m">{b.alasanSelisih ? LABEL_ALASAN[b.alasanSelisih] : "-"}</p>
      <p className="text-style-body-s text-fg-muted">{b.keteranganSelisih ?? ""}</p>
    </li>
  );
}

/** Baris opname hanya-baca. Setelah final ditambah stok sebelum koreksi dan stok akhir. */
export function TabelBaris({ baris, sudahFinal }: { baris: BarisOpnameDto[]; sudahFinal: boolean }) {
  if (baris.length === 0) return <p className="text-style-body-s text-fg-muted">Belum ada produk di opname ini.</p>;
  return (
    <section className="flex flex-col gap-2" aria-label="Baris opname">
      <div
        className={cn(
          "hidden border-b border-border-default px-2 pb-2 text-style-label-kolom text-fg-muted",
          sudahFinal ? KOLOM_FINAL : KOLOM_BIASA,
        )}
      >
        <span>Produk</span>
        <span className="text-right">Sistem</span>
        <span className="text-right">Fisik</span>
        <span className="text-right">Selisih</span>
        {sudahFinal ? <span className="text-right">Sebelum koreksi</span> : null}
        {sudahFinal ? <span className="text-right">Stok akhir</span> : null}
        <span>Alasan</span>
        <span>Keterangan</span>
      </div>
      <ul className="flex flex-col gap-3 md:gap-0">
        {baris.map((b) => (
          <BarisBaca key={b.produkId} b={b} sudahFinal={sudahFinal} />
        ))}
      </ul>
    </section>
  );
}
