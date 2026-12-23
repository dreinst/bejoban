"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { StatusHargaBatch } from "@/features/produk/tipe";
import { angka } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import type { BarisDetailBarangMasukDto } from "../tipe";

const TEKS_STATUS: Record<StatusHargaBatch, string> = { berlaku: "Berlaku", menunggu: "Menunggu owner", ditolak: "Ditolak" };
const VARIAN_STATUS: Record<StatusHargaBatch, "sukses" | "peringatan" | "destructive"> = {
  berlaku: "sukses",
  menunggu: "peringatan",
  ditolak: "destructive",
};

function LencanaHarga({ batch }: { batch: BarisDetailBarangMasukDto["batch"] }) {
  if (!batch) return <span className="text-style-caption text-fg-muted">–</span>;
  return <Badge variant={VARIAN_STATUS[batch.statusHarga]}>{TEKS_STATUS[batch.statusHarga]}</Badge>;
}

/** "10 pcs", atau "2 karton (isi 12) = 24 pcs": isi dicatat saat diterima, bisa beda dari isi satuan sekarang. */
function teksJumlah(b: BarisDetailBarangMasukDto): string {
  if (b.isiSatuan === 1) return `${angka(b.jumlahPcs)} pcs`;
  return `${angka(b.jumlahSatuan)} ${b.satuan} (isi ${angka(b.isiSatuan)}) = ${angka(b.jumlahPcs)} pcs`;
}

function HargaJualBatch({ baris }: { baris: BarisDetailBarangMasukDto }) {
  if (!baris.batch) return <>–</>;
  return (
    <span className="flex flex-col whitespace-nowrap">
      {formatRupiah(baris.batch.hargaJual)}
      {baris.batch.hargaDiajukan ? (
        <span className="text-style-caption text-fg-muted">diajukan {formatRupiah(baris.batch.hargaDiajukan)}</span>
      ) : null}
    </span>
  );
}

/** Harga per pcs, ditambah harga per satuan yang diketik (per karton, per lusin) supaya mudah dicocokkan dengan nota. */
function HargaBeli({ b }: { b: BarisDetailBarangMasukDto }) {
  return (
    <span className="flex flex-col">
      {formatRupiah(b.hargaBeliPcs)}
      {b.isiSatuan > 1 ? (
        <span className="text-style-caption text-fg-muted">
          {formatRupiah(b.hargaBeliSatuan)} per {b.satuan}
        </span>
      ) : null}
    </span>
  );
}

function NamaProduk({ b }: { b: BarisDetailBarangMasukDto }) {
  return (
    <Link href={`/produk/${b.produk.id}`} className="flex min-h-11 min-w-0 flex-col justify-center hover:underline">
      <span className="text-style-caption text-fg-muted">{b.produk.kode}</span>
      <span className="text-style-body-m-strong">{b.produk.nama}</span>
    </Link>
  );
}

function BarisTabel({ b }: { b: BarisDetailBarangMasukDto }) {
  return (
    <TableRow>
      <TableCell className="min-w-64">
        <NamaProduk b={b} />
      </TableCell>
      <TableCell angka className="whitespace-nowrap">
        {teksJumlah(b)}
      </TableCell>
      <TableCell angka className="whitespace-nowrap">
        <HargaBeli b={b} />
      </TableCell>
      <TableCell angka>
        <HargaJualBatch baris={b} />
      </TableCell>
      <TableCell>
        <LencanaHarga batch={b.batch} />
      </TableCell>
      <TableCell angka>{b.batch ? angka(b.batch.sisa) : "–"}</TableCell>
    </TableRow>
  );
}

/** Tabel untuk layar lebar. */
export function TabelDetail({ baris }: { baris: BarisDetailBarangMasukDto[] }): React.JSX.Element {
  return (
    <div className="hidden overflow-x-auto md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Produk</TableHead>
            <TableHead angka>Jumlah</TableHead>
            <TableHead angka>Beli per pcs</TableHead>
            <TableHead angka>Jual batch</TableHead>
            <TableHead>Status harga</TableHead>
            <TableHead angka>Sisa</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {baris.map((b) => (
            <BarisTabel key={b.id} b={b} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Angka({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-style-caption text-fg-muted">{label}</span>
      <span className="text-style-body-m tabular-nums">{children}</span>
    </span>
  );
}

/** Kartu per barang untuk ponsel. */
export function KartuDetail({ baris }: { baris: BarisDetailBarangMasukDto[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {baris.map((b) => (
        <li key={b.id} className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
          <span className="flex items-start justify-between gap-2">
            <NamaProduk b={b} />
            <LencanaHarga batch={b.batch} />
          </span>
          <span className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border-default pt-3">
            <Angka label="Jumlah">{teksJumlah(b)}</Angka>
            <Angka label="Sisa">{b.batch ? `${angka(b.batch.sisa)} pcs` : "–"}</Angka>
            <Angka label="Beli per pcs">
              <HargaBeli b={b} />
            </Angka>
            <Angka label="Jual batch">
              <HargaJualBatch baris={b} />
            </Angka>
          </span>
        </li>
      ))}
    </ul>
  );
}
