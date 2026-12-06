"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { StatusHargaBatch } from "@/features/produk/tipe";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB } from "@/lib/waktu";
import { tanggal } from "@/lib/format";
import { useDetailBarangMasuk, useSegarkanBarangMasukRealtime } from "../hooks";
import type { BarisDetailBarangMasukDto, DetailBarangMasukDto } from "../tipe";

const HTTP_TIDAK_DITEMUKAN = 404;

function LencanaHarga({ batch }: { batch: BarisDetailBarangMasukDto["batch"] }) {
  if (!batch) return <span className="text-style-caption text-fg-muted">–</span>;
  const teks: Record<StatusHargaBatch, string> = { berlaku: "Berlaku", menunggu: "Menunggu owner", ditolak: "Ditolak" };
  const varian: Record<StatusHargaBatch, "sukses" | "peringatan" | "destructive"> = {
    berlaku: "sukses",
    menunggu: "peringatan",
    ditolak: "destructive",
  };
  return <Badge variant={varian[batch.statusHarga]}>{teks[batch.statusHarga]}</Badge>;
}

function HargaJualBatch({ baris }: { baris: BarisDetailBarangMasukDto }) {
  if (!baris.batch) return <>–</>;
  return (
    <span className="flex flex-col items-end">
      {formatRupiah(baris.batch.hargaJual)}
      {baris.batch.hargaDiajukan ? (
        <span className="text-style-caption text-fg-muted">diajukan {formatRupiah(baris.batch.hargaDiajukan)}</span>
      ) : null}
    </span>
  );
}

function Kepala({ dokumen }: { dokumen: DetailBarangMasukDto }) {
  const data: [string, string][] = [
    ["Cabang", dokumen.cabang?.nama ?? "–"],
    ["Pemasok", `${dokumen.pemasok} (${dokumen.jenisPemasok})`],
    ["Tanggal pesan", dokumen.tanggalPesan ? tanggal(dokumen.tanggalPesan) : "–"],
    ["Diterima", formatWaktuWIB(dokumen.tanggalTerima)],
    ["Dicatat oleh", dokumen.pencatat],
  ];
  return (
    <dl className="grid gap-3 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-2 md:grid-cols-3 md:p-6">
      {data.map(([label, isi]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="text-style-caption text-fg-muted">{label}</dt>
          <dd className="text-style-body-m">{isi}</dd>
        </div>
      ))}
    </dl>
  );
}

function TabelBaris({ baris }: { baris: BarisDetailBarangMasukDto[] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Produk</TableHead>
            <TableHead>Input</TableHead>
            <TableHead angka>Pcs</TableHead>
            <TableHead angka>Harga beli / pcs</TableHead>
            <TableHead angka>Harga jual batch</TableHead>
            <TableHead>Status harga</TableHead>
            <TableHead angka>Sisa batch</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {baris.map((b) => (
            <TableRow key={b.id}>
              <TableCell>
                <Link href={`/produk/${b.produk.id}`} className="flex flex-col hover:underline">
                  <span className="text-style-caption text-fg-muted">{b.produk.kode}</span>
                  <span className="text-style-body-m-strong">{b.produk.nama}</span>
                </Link>
              </TableCell>
              <TableCell>
                {b.jumlahSatuan} {b.satuan} (isi {b.isiSatuan}) @ {formatRupiah(b.hargaBeliSatuan)}
              </TableCell>
              <TableCell angka>{b.jumlahPcs}</TableCell>
              <TableCell angka>{formatRupiah(b.hargaBeliPcs)}</TableCell>
              <TableCell angka>
                <HargaJualBatch baris={b} />
              </TableCell>
              <TableCell>
                <LencanaHarga batch={b.batch} />
              </TableCell>
              <TableCell angka>{b.batch?.sisa ?? "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function LayarDetailBarangMasuk({ id }: { id: number }) {
  useSegarkanBarangMasukRealtime();
  const detail = useDetailBarangMasuk(id);
  const kembali = (
    <Link href="/barang-masuk" className={buttonVariants({ variant: "outline", className: "h-11" })}>
      Kembali ke daftar
    </Link>
  );

  if (detail.isPending) return <Bingkai judul="Barang masuk"><KeadaanMemuat teks="Memuat dokumen..." /></Bingkai>;
  if (detail.isError && detail.error instanceof GalatKlien && detail.error.status === HTTP_TIDAK_DITEMUKAN) {
    return (
      <Bingkai judul="Barang masuk">
        <KeadaanKosong judul="Dokumen tidak ditemukan" keterangan="Dokumen ini tidak ada atau milik cabang lain." aksi={kembali} />
      </Bingkai>
    );
  }
  if (detail.isError) {
    return (
      <Bingkai judul="Barang masuk">
        <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
      </Bingkai>
    );
  }
  return (
    <Bingkai judul={detail.data.nomor} aksi={kembali}>
      <Kepala dokumen={detail.data} />
      <TabelBaris baris={detail.data.baris} />
    </Bingkai>
  );
}

function Bingkai({ judul, aksi, children }: { judul: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul={judul} aksi={aksi} />
      {children}
    </main>
  );
}
