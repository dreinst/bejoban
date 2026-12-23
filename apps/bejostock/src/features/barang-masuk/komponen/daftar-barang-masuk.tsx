"use client";

import { ChevronRightIcon, HandshakeIcon, StoreIcon, TruckIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { BarangMasukRingkasDto, JenisPemasok } from "../tipe";

const GAYA_PEMASOK: Record<JenisPemasok, { label: string; Ikon: LucideIcon; kelas: string }> = {
  distributor: { label: "Distributor", Ikon: TruckIcon, kelas: "border-accent-line bg-accent-subtle text-accent-fg" },
  rekanan: { label: "Rekanan", Ikon: HandshakeIcon, kelas: "border-border-default bg-surface-subtle text-fg-muted" },
};

/** Jenis pemasok sebagai badge lembut: informasi pendukung, jadi tidak boleh lebih mencolok dari nomor dokumen. */
export function BadgePemasok({ jenis }: { jenis: JenisPemasok }): React.JSX.Element {
  const gaya = GAYA_PEMASOK[jenis];
  return (
    <Badge variant="outline" className={cn("gap-1", gaya.kelas)}>
      <gaya.Ikon aria-hidden className="size-3.5" />
      {gaya.label}
    </Badge>
  );
}

function alamat(d: BarangMasukRingkasDto): string {
  return `/barang-masuk/${d.id}`;
}

/** Klik di tautan nomor sudah ditangani tautan itu (termasuk Cmd/Ctrl+klik ke tab baru), jadi baris tidak ikut pindah. */
function dariTautan(e: React.MouseEvent): boolean {
  return e.target instanceof Element && e.target.closest("a") !== null;
}

/** Tabel untuk layar lebar. Seluruh baris bisa diklik; tautan di nomor tetap ada untuk keyboard. */
export function TabelBarangMasuk({ data }: { data: BarangMasukRingkasDto[] }): React.JSX.Element {
  const router = useRouter();
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nomor</TableHead>
            <TableHead>Diterima</TableHead>
            <TableHead>Cabang</TableHead>
            <TableHead>Pemasok</TableHead>
            <TableHead angka>Produk</TableHead>
            <TableHead angka>Total pcs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((d) => (
            <TableRow
              key={d.id}
              className="cursor-pointer hover:bg-hover"
              onClick={(e) => {
                if (!dariTautan(e)) router.push(alamat(d));
              }}
            >
              <TableCell>
                <Link href={alamat(d)} className="text-style-body-m-strong hover:underline">
                  {d.nomor}
                </Link>
                <span className="block text-style-caption text-fg-muted">oleh {d.pencatat}</span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatWaktuWIB(d.tanggalTerima)}</TableCell>
              <TableCell>{d.cabang?.nama ?? "–"}</TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-2">
                  {d.pemasok} <BadgePemasok jenis={d.jenisPemasok} />
                </span>
              </TableCell>
              <TableCell angka>{angka(d.jumlahBaris)}</TableCell>
              <TableCell angka>{angka(d.totalPcs)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function KartuSatu({ d }: { d: BarangMasukRingkasDto }) {
  return (
    <Link
      href={alamat(d)}
      className="flex min-h-11 flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 hover:bg-hover"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-style-body-m-strong">{d.nomor}</span>
        <span className="flex shrink-0 items-center gap-1 text-style-body-s text-fg-muted">
          <StoreIcon aria-hidden className="size-4" />
          {d.cabang?.nama ?? "–"}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-2 text-style-body-m">
        {d.pemasok} <BadgePemasok jenis={d.jenisPemasok} />
      </span>
      <span className="flex items-center justify-between gap-2 border-t border-border-default pt-2 text-style-body-s text-fg-muted">
        <span className="flex flex-col">
          <span>{formatWaktuWIB(d.tanggalTerima)}</span>
          <span className="text-fg">
            {angka(d.jumlahBaris)} produk · {angka(d.totalPcs)} pcs
          </span>
        </span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
      </span>
    </Link>
  );
}

/** Kartu untuk ponsel. */
export function KartuBarangMasuk({ data }: { data: BarangMasukRingkasDto[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {data.map((d) => (
        <li key={d.id}>
          <KartuSatu d={d} />
        </li>
      ))}
    </ul>
  );
}
