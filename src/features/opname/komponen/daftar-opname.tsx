"use client";

import { ChevronRightIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { OpnameRingkasDto } from "../tipe";
import { BadgeStatus } from "./badge-opname";

function alamat(o: OpnameRingkasDto): string {
  return `/opname/${o.id}`;
}

function TeksBerselisih({ jumlah }: { jumlah: number }) {
  return <span className={cn("tabular-nums", jumlah > 0 ? "font-bold text-fg" : "text-fg-muted")}>{angka(jumlah)}</span>;
}

/** Tabel untuk layar lebar. Seluruh baris bisa diklik; tautan di nomor tetap ada untuk keyboard. */
export function TabelOpname({ data }: { data: OpnameRingkasDto[] }): React.JSX.Element {
  const router = useRouter();
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nomor</TableHead>
            <TableHead>Dibuat</TableHead>
            <TableHead>Cabang</TableHead>
            <TableHead>Status</TableHead>
            <TableHead angka>Produk</TableHead>
            <TableHead angka>Berselisih</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((o) => (
            <TableRow key={o.id} className="cursor-pointer hover:bg-hover" onClick={() => router.push(alamat(o))}>
              <TableCell>
                <Link href={alamat(o)} className="text-style-body-m-strong hover:underline">
                  {o.nomor}
                </Link>
                <span className="block text-style-caption text-fg-muted">oleh {o.penginput.username}</span>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatWaktuWIB(o.tanggal)}</TableCell>
              <TableCell>{o.cabang.nama}</TableCell>
              <TableCell>
                <BadgeStatus status={o.status} />
              </TableCell>
              <TableCell angka>{angka(o.jumlahBaris)}</TableCell>
              <TableCell angka>
                <TeksBerselisih jumlah={o.jumlahBerselisih} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function KartuSatu({ o }: { o: OpnameRingkasDto }) {
  return (
    <Link
      href={alamat(o)}
      className="flex min-h-11 flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 hover:bg-hover"
    >
      <span className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-style-body-m-strong whitespace-nowrap">{o.nomor}</span>
        <BadgeStatus status={o.status} />
      </span>
      <span className="flex flex-wrap items-center gap-x-1 text-style-body-s text-fg-muted">
        <StoreIcon aria-hidden className="size-4" />
        {o.cabang.nama} · oleh {o.penginput.username}
      </span>
      <span className="flex items-center justify-between gap-2 border-t border-border-default pt-2 text-style-body-s text-fg-muted">
        <span className="flex flex-col">
          <span>{formatWaktuWIB(o.tanggal)}</span>
          <span className="text-fg">
            {angka(o.jumlahBaris)} produk · <TeksBerselisih jumlah={o.jumlahBerselisih} /> berselisih
          </span>
        </span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
      </span>
    </Link>
  );
}

/** Kartu untuk ponsel. */
export function KartuOpname({ data }: { data: OpnameRingkasDto[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {data.map((o) => (
        <li key={o.id}>
          <KartuSatu o={o} />
        </li>
      ))}
    </ul>
  );
}
