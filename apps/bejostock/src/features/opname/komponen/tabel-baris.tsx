"use client";

import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { angka } from "@/lib/format";
import type { BarisOpnameDto } from "../tipe";
import { AlatBaris, NavigasiBaris, useSaringBaris, type SaringanBaris } from "./alat-baris";
import { BadgeAlasan, TeksSelisih } from "./badge-opname";

function cocokSaringan(b: BarisOpnameDto, saringan: SaringanBaris | null): boolean {
  if (saringan === null) return true;
  if (saringan === "berselisih") return b.selisih !== 0;
  return b.selisih !== 0 && b.alasanSelisih === null;
}

function SelAlasan({ b }: { b: BarisOpnameDto }) {
  if (b.alasanSelisih === null) return <span className="text-fg-muted">–</span>;
  return <BadgeAlasan alasan={b.alasanSelisih} />;
}

function NamaProduk({ b }: { b: BarisOpnameDto }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-style-body-m-strong">{b.nama}</span>
      <span className="text-style-caption text-fg-muted">
        {b.kode} · {b.kategori}
      </span>
    </span>
  );
}

function TabelLebar({ baris, sudahFinal }: { baris: BarisOpnameDto[]; sudahFinal: boolean }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Produk</TableHead>
            <TableHead angka>Sistem</TableHead>
            <TableHead angka>Fisik</TableHead>
            <TableHead angka>Selisih</TableHead>
            {sudahFinal ? <TableHead angka className="whitespace-nowrap">Sebelum koreksi</TableHead> : null}
            {sudahFinal ? <TableHead angka className="whitespace-nowrap">Stok akhir</TableHead> : null}
            <TableHead>Alasan</TableHead>
            <TableHead>Keterangan</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {baris.map((b) => (
            <TableRow key={b.produkId}>
              <TableCell className="min-w-44">
                <NamaProduk b={b} />
              </TableCell>
              <TableCell angka>{angka(b.stokSistem)}</TableCell>
              <TableCell angka>{angka(b.stokFisik)}</TableCell>
              <TableCell angka>
                <TeksSelisih selisih={b.selisih} />
              </TableCell>
              {sudahFinal ? <TableCell angka>{b.stokSebelumKoreksi === null ? "–" : angka(b.stokSebelumKoreksi)}</TableCell> : null}
              {sudahFinal ? <TableCell angka>{b.stokAkhir === null ? "–" : angka(b.stokAkhir)}</TableCell> : null}
              <TableCell>
                <SelAlasan b={b} />
              </TableCell>
              <TableCell className="text-style-body-s text-fg-muted">{b.keteranganSelisih ?? ""}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Angka({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-style-caption text-fg-muted">{label}</dt>
      <dd className="text-style-body-m-strong tabular-nums">{children}</dd>
    </div>
  );
}

function KartuSatu({ b, sudahFinal }: { b: BarisOpnameDto; sudahFinal: boolean }) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <NamaProduk b={b} />
      <dl className="grid grid-cols-3 gap-2 border-t border-border-default pt-3">
        <Angka label="Sistem">{angka(b.stokSistem)}</Angka>
        <Angka label="Fisik">{angka(b.stokFisik)}</Angka>
        <Angka label="Selisih">
          <TeksSelisih selisih={b.selisih} />
        </Angka>
        {sudahFinal ? <Angka label="Sebelum koreksi">{b.stokSebelumKoreksi === null ? "–" : angka(b.stokSebelumKoreksi)}</Angka> : null}
        {sudahFinal ? <Angka label="Stok akhir">{b.stokAkhir === null ? "–" : angka(b.stokAkhir)}</Angka> : null}
      </dl>
      {b.alasanSelisih !== null ? (
        <div className="flex flex-wrap items-center gap-2">
          <BadgeAlasan alasan={b.alasanSelisih} />
          {b.keteranganSelisih ? <span className="text-style-body-s text-fg-muted">{b.keteranganSelisih}</span> : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * Baris opname hanya-baca. Bawaannya hanya baris berselisih, karena yang perlu diperiksa owner hanya itu; setelah
 * final ditambah stok sebelum koreksi dan stok akhir.
 */
export function TabelBaris({ baris, sudahFinal }: { baris: BarisOpnameDto[]; sudahFinal: boolean }): React.JSX.Element {
  const adaBerselisih = baris.some((b) => b.selisih !== 0);
  const hasil = useSaringBaris(baris, cocokSaringan, adaBerselisih ? "berselisih" : null);

  if (baris.length === 0) return <KeadaanKosong judul="Belum ada produk" keterangan="Admin belum menambahkan produk ke opname ini." />;
  return (
    <section className="flex flex-col gap-3" aria-label="Baris opname">
      <AlatBaris judul="Produk" jumlah={baris.length} hasil={hasil} untukDraf={false} />
      {hasil.tampil.length === 0 ? (
        <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata lain atau pilih Semua produk." />
      ) : (
        <>
          <TabelLebar baris={hasil.tampil} sudahFinal={sudahFinal} />
          <ul className="flex flex-col gap-3 md:hidden">
            {hasil.tampil.map((b) => (
              <KartuSatu key={b.produkId} b={b} sudahFinal={sudahFinal} />
            ))}
          </ul>
        </>
      )}
      <NavigasiBaris hasil={hasil} />
    </section>
  );
}
