"use client";

import { ArrowLeftIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { KotakCari } from "@/features/produk/komponen/saringan-produk";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { angka, tanggal } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import { useDetailBarangMasuk, useSegarkanBarangMasukRealtime } from "../hooks";
import type { BarisDetailBarangMasukDto, DetailBarangMasukDto } from "../tipe";
import { BadgePemasok } from "./daftar-barang-masuk";
import { KartuDetail, TabelDetail } from "./tabel-detail-barang-masuk";

const HTTP_TIDAK_DITEMUKAN = 404;
/** Dokumen stok awal bisa ratusan baris; dirender per halaman supaya layar tetap ringan. */
const PER_HALAMAN_BARIS = 50;
/** Kotak cari baru berguna bila barisnya lebih dari satu layar. */
const BATAS_TANPA_CARI = 10;

function TautanKembali() {
  return (
    <Link
      href="/barang-masuk"
      className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 h-11 self-start text-fg-muted md:h-9" })}
    >
      <ArrowLeftIcon aria-hidden />
      Barang masuk
    </Link>
  );
}

function Info({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-style-caption text-fg-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2 text-style-body-m">{children}</dd>
    </div>
  );
}

function Statistik({ label, nilai, className }: { label: string; nilai: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <span className="text-style-caption text-fg-muted">{label}</span>
      <span className="text-style-h3 whitespace-nowrap tabular-nums">{nilai}</span>
    </div>
  );
}

function totalBeli(baris: BarisDetailBarangMasukDto[]): number {
  return baris.reduce((jumlah, b) => jumlah + b.jumlahSatuan * Number(b.hargaBeliSatuan), 0);
}

function KartuInfo({ dokumen }: { dokumen: DetailBarangMasukDto }) {
  const totalPcs = dokumen.baris.reduce((jumlah, b) => jumlah + b.jumlahPcs, 0);
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Info label="Pemasok" className="col-span-2 lg:col-span-1">
          {dokumen.pemasok} <BadgePemasok jenis={dokumen.jenisPemasok} />
        </Info>
        <Info label="Tanggal pesan">{dokumen.tanggalPesan ? tanggal(dokumen.tanggalPesan) : "–"}</Info>
        <Info label="Diterima">{formatWaktuWIB(dokumen.tanggalTerima)}</Info>
        <Info label="Dicatat oleh" className="col-span-2 sm:col-span-1">{dokumen.pencatat}</Info>
      </dl>
      <div className="grid grid-cols-2 gap-4 border-t border-border-default pt-4 sm:grid-cols-3">
        <Statistik label="Produk" nilai={angka(dokumen.baris.length)} />
        <Statistik label="Total pcs" nilai={angka(totalPcs)} />
        <Statistik label="Total beli" nilai={formatRupiah(totalBeli(dokumen.baris))} className="col-span-2 sm:col-span-1" />
      </div>
    </section>
  );
}

function cocok(b: BarisDetailBarangMasukDto, kata: string): boolean {
  const dicari = kata.trim().toLowerCase();
  if (dicari === "") return true;
  return b.produk.nama.toLowerCase().includes(dicari) || b.produk.kode.toLowerCase().includes(dicari);
}

function DaftarBaris({ baris }: { baris: BarisDetailBarangMasukDto[] }) {
  const [kata, setKata] = useState("");
  const [halaman, setHalaman] = useState(1);
  const tersaring = baris.filter((b) => cocok(b, kata));
  const awal = (halaman - 1) * PER_HALAMAN_BARIS;
  const tampil = tersaring.slice(awal, awal + PER_HALAMAN_BARIS);
  const cari = (v: string) => {
    setKata(v);
    setHalaman(1);
  };

  return (
    <section aria-labelledby="judul-barang" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="judul-barang" className="text-style-h4">
          Barang ({angka(baris.length)})
        </h2>
        {baris.length > BATAS_TANPA_CARI ? (
          <KotakCari kata={kata} ubah={cari} placeholder="Cari kode atau nama" label="Cari barang" className="sm:w-72" />
        ) : null}
      </div>
      {tampil.length === 0 ? (
        <KeadaanKosong judul="Barang tidak ditemukan" keterangan="Coba kode atau nama lain." />
      ) : (
        <>
          <TabelDetail baris={tampil} />
          <KartuDetail baris={tampil} />
        </>
      )}
      <NavigasiHalaman halaman={halaman} total={tersaring.length} per={PER_HALAMAN_BARIS} pindah={setHalaman} />
    </section>
  );
}

function KepalaDetail({ dokumen }: { dokumen: DetailBarangMasukDto }) {
  return (
    <KepalaHalaman
      judul={dokumen.nomor}
      aksi={
        <Badge variant="outline" className="h-8 gap-1 px-3 text-style-body-m">
          <StoreIcon aria-hidden className="size-4" />
          {dokumen.cabang?.nama ?? "–"}
        </Badge>
      }
    />
  );
}

export function LayarDetailBarangMasuk({ id }: { id: number }): React.JSX.Element {
  useSegarkanBarangMasukRealtime();
  const detail = useDetailBarangMasuk(id);

  if (detail.isPending) return <Bingkai><KeadaanMemuat teks="Memuat dokumen..." /></Bingkai>;
  if (detail.isError && detail.error instanceof GalatKlien && detail.error.status === HTTP_TIDAK_DITEMUKAN) {
    return (
      <Bingkai>
        <KeadaanKosong judul="Dokumen tidak ditemukan" keterangan="Dokumen ini tidak ada atau milik cabang lain." />
      </Bingkai>
    );
  }
  if (detail.isError) {
    return (
      <Bingkai>
        <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
      </Bingkai>
    );
  }
  return (
    <Bingkai>
      <KepalaDetail dokumen={detail.data} />
      <KartuInfo dokumen={detail.data} />
      <DaftarBaris baris={detail.data.baris} />
    </Bingkai>
  );
}

function Bingkai({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-col gap-4 p-4 md:p-8">
      <TautanKembali />
      {children}
    </main>
  );
}
