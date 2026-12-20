"use client";

import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { statusCabang, type StatusStok } from "@/features/stok/status";
import { cn } from "@/lib/utils";
import type { Isian } from "../isian-batas";
import { BATAS_TERBESAR, galatIsianBatas } from "../skema";
import type { BarisBatasDto, StokCabangLainDto } from "../tipe";
import { labelStatus } from "./tingkat";

export type KolomCabang = { cabangId: number; nama: string };

/** Fokus ke isian satu produk. Tabel dan kartu sama-sama ada di halaman; yang tersembunyi dilewati. */
export function fokusIsianBatas(produkId: number): void {
  const semua = document.querySelectorAll<HTMLInputElement>(`[data-isian-batas="${produkId}"]`);
  const terlihat = [...semua].find((el) => el.offsetParent !== null);
  terlihat?.scrollIntoView({ block: "center" });
  terlihat?.focus({ preventScroll: true });
}

type PropsDaftar = {
  data: BarisBatasDto[];
  cabang: KolomCabang[];
  isian: Isian;
  ubah: (produkId: number, teks: string) => void;
};

type KeadaanBaris = {
  nilai: string;
  galat: string | null;
  sudahBerubah: boolean;
  /** Batas sah yang sedang diketik; null bila isian belum disentuh atau tidak sah. */
  batasDiketik: number | null;
};

/**
 * Batas yang dipakai untuk mewarnai stok ikut isian yang sedang diketik (bila sah), supaya owner langsung
 * melihat cabang mana yang akan masuk peringatan sebelum menyimpan. Selama belum diketik, warna memakai
 * batas tersimpan di cabang itu sendiri, sama seperti /produk dan kartu peringatan.
 */
function keadaanBaris(
  baris: BarisBatasDto,
  isian: string | undefined,
): KeadaanBaris {
  if (isian === undefined) {
    return {
      nilai: String(baris.batas),
      galat: null,
      sudahBerubah: false,
      batasDiketik: null,
    };
  }
  const galat = galatIsianBatas(isian);
  if (galat !== null)
    return {
      nilai: isian,
      galat,
      sudahBerubah: false,
      batasDiketik: null,
    };
  const batas = Number(isian);
  return {
    nilai: isian,
    galat: null,
    sudahBerubah: batas !== baris.batas,
    batasDiketik: batas,
  };
}

/** Teks kuning sulit dibaca, jadi status ditandai dengan latar (token Figma: kuning dan merah untuk latar). */
const WARNA_STOK: Record<StatusStok, string> = {
  habis: "bg-error-bg text-error-fg",
  menipis: "bg-warning-bg text-fg",
  aman: "text-fg",
};

/** Stok saat ini di satu cabang. Warna dan teks tersembunyi menyebut statusnya, jadi tidak hanya bergantung warna. */
function AngkaStokCabang({
  stok,
  batasDiketik,
}: {
  stok: StokCabangLainDto | undefined;
  batasDiketik: number | null;
}) {
  if (stok === undefined) return <span className="text-fg-muted">–</span>;
  const { jumlah } = stok;
  // Batas 0 berarti peringatan mati: stok tidak ditandai menipis, hanya habis bila benar-benar 0.
  const status = statusCabang(jumlah, batasDiketik ?? stok.batas);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-baseline gap-1 rounded-md px-1.5 py-0.5 text-style-angka-tabel",
        WARNA_STOK[status],
      )}
    >
      {jumlah}
      <span className="text-style-caption opacity-70">pcs</span>
      {status === "aman" ? null : (
        <span className="sr-only">, {labelStatus(status).toLowerCase()}</span>
      )}
    </span>
  );
}

function stokDi(baris: BarisBatasDto, cabangId: number): StokCabangLainDto | undefined {
  return baris.stok.find((s) => s.cabangId === cabangId);
}

function IsianBatas({
  baris,
  keadaan,
  ubah,
}: {
  baris: BarisBatasDto;
  keadaan: KeadaanBaris;
  ubah: (teks: string) => void;
}) {
  const idGalat = useId();
  return (
    <div className="flex flex-col gap-1">
      <Input
        data-isian-batas={baris.produkId}
        type="number"
        inputMode="numeric"
        min={0}
        max={BATAS_TERBESAR}
        step={1}
        value={keadaan.nilai}
        onChange={(e) => ubah(e.target.value)}
        aria-label={`Batas minimum ${baris.nama}`}
        aria-invalid={keadaan.galat !== null}
        aria-describedby={keadaan.galat ? idGalat : undefined}
        className={cn(
          "h-11 w-24 text-right md:h-10",
          keadaan.sudahBerubah && "border-accent",
        )}
      />
      {keadaan.galat ? (
        <p id={idGalat} className="max-w-32 text-style-caption text-error-fg">
          {keadaan.galat}
        </p>
      ) : null}
    </div>
  );
}

function IdentitasProduk({
  baris,
  sudahBerubah,
}: {
  baris: BarisBatasDto;
  sudahBerubah: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="flex items-center gap-2 text-style-body-m-strong">
        <span className="truncate">{baris.nama}</span>
        {sudahBerubah ? <Badge variant="default">Berubah</Badge> : null}
      </span>
      <span className="truncate text-style-caption text-fg-muted">
        {baris.kode} · {baris.kategori.nama}
      </span>
    </div>
  );
}

/** Tabel untuk layar lebar: kolom isian batas paling kanan supaya mata bergerak dari stok ke batas. */
export function TabelBatas({ data, cabang, isian, ubah }: PropsDaftar) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Produk</TableHead>
            {cabang.map((c) => (
              <TableHead key={c.cabangId} angka>
                {c.nama}
                <span className="block text-style-caption font-normal normal-case text-fg-muted">
                  stok saat ini
                </span>
              </TableHead>
            ))}
            <TableHead className="w-32 text-right">Batas minimum</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((b) => {
            const keadaan = keadaanBaris(b, isian[b.produkId]);
            return (
              <TableRow
                key={b.produkId}
                className={cn(
                  keadaan.sudahBerubah && "bg-selected hover:bg-selected",
                )}
              >
                <TableCell className="max-w-80">
                  <IdentitasProduk
                    baris={b}
                    sudahBerubah={keadaan.sudahBerubah}
                  />
                </TableCell>
                {cabang.map((c) => (
                  <TableCell key={c.cabangId} angka>
                    <AngkaStokCabang
                      stok={stokDi(b, c.cabangId)}
                      batasDiketik={keadaan.batasDiketik}
                    />
                  </TableCell>
                ))}
                <TableCell>
                  <div className="ml-auto w-fit">
                    <IsianBatas
                      baris={b}
                      keadaan={keadaan}
                      ubah={(teks) => ubah(b.produkId, teks)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** Kartu ringkas untuk ponsel: produk di atas, di bawahnya stok tiap cabang dan isian batas sebaris. */
export function KartuBatas({ data, cabang, isian, ubah }: PropsDaftar) {
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {data.map((b) => {
        const keadaan = keadaanBaris(b, isian[b.produkId]);
        return (
          <li
            key={b.produkId}
            className={cn(
              "flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-3",
              keadaan.sudahBerubah && "border-accent bg-selected",
            )}
          >
            <IdentitasProduk baris={b} sudahBerubah={keadaan.sudahBerubah} />
            {/* Stok tiap cabang lalu isian batas dalam satu baris, dengan label pendek supaya muat di 360 px. */}
            <div className="flex items-end gap-3">
              <div className="grid flex-1 auto-cols-fr grid-flow-col gap-3">
                {cabang.map((c) => (
                  <div key={c.cabangId} className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-style-caption text-fg-muted">
                      <span className="sr-only">Stok saat ini di </span>
                      {c.nama}
                    </span>
                    <AngkaStokCabang
                      stok={stokDi(b, c.cabangId)}
                      batasDiketik={keadaan.batasDiketik}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span aria-hidden className="text-style-caption text-fg-muted">
                  Batas
                </span>
                <IsianBatas
                  baris={b}
                  keadaan={keadaan}
                  ubah={(teks) => ubah(b.produkId, teks)}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
