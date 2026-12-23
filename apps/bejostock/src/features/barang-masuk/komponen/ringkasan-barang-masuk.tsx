"use client";

import { ArrowLeftIcon, CheckIcon, StoreIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { angka } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import { useBanyakProdukBaris, type ProdukBaris } from "../hooks";
import type { PeranHarga } from "../server/hitung";
import type { InputBarangMasuk } from "../tipe";
import { BadgePemasok } from "./daftar-barang-masuk";
import { infoBaris, type InfoBaris } from "./info-baris";

type Props = {
  nilai: InputBarangMasuk;
  peran: PeranHarga;
  namaCabang: string;
  menyimpan: boolean;
  kembali: () => void;
  simpan: () => void;
};

type BarisRingkas = { baris: InputBarangMasuk["baris"][number]; produk: ProdukBaris | undefined; info: InfoBaris };

function teksRupiah(nilai: number | null): string {
  if (nilai === null) return "?";
  return formatRupiah(nilai);
}

function Angka({ label, nilai, utama = false }: { label: string; nilai: string; utama?: boolean }) {
  return (
    <span className="flex flex-col sm:items-end">
      <span className="text-style-caption text-fg-muted">{label}</span>
      <span className={utama ? "text-style-body-m-strong tabular-nums" : "text-style-body-m tabular-nums"}>{nilai}</span>
    </span>
  );
}

function ItemRingkas({ baris, produk, info }: BarisRingkas) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-style-caption text-fg-muted">{produk?.kode ?? `Produk ${baris.produkId}`}</span>
        <span className="text-style-body-m-strong">{produk?.nama ?? ""}</span>
        {info.perluPersetujuan ? (
          <span>
            <Badge variant="peringatan">Harga {formatRupiah(baris.hargaJual)} menunggu owner</Badge>
          </span>
        ) : null}
      </span>
      <span className="grid shrink-0 grid-cols-2 gap-x-5 gap-y-2 sm:flex sm:gap-6">
        <Angka label="Jumlah" nilai={`${angka(info.jumlahPcs ?? 0)} pcs`} />
        <Angka label="Beli per pcs" nilai={teksRupiah(info.hargaBeliPcs)} />
        <Angka label="Jual batch" nilai={teksRupiah(info.hargaBatch)} />
        <Angka label="Subtotal" nilai={teksRupiah(info.subtotalBeli)} utama />
      </span>
    </li>
  );
}

function KepalaRingkasan({ nilai, namaCabang }: { nilai: InputBarangMasuk; namaCabang: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 id="judul-ringkasan" className="text-style-h2">
        Periksa sebelum menyimpan
      </h2>
      <p className="flex flex-wrap items-center gap-2 text-style-body-m">
        <span className="flex items-center gap-1">
          <StoreIcon aria-hidden className="size-4 text-fg-muted" />
          {namaCabang}
        </span>
        <span aria-hidden className="text-fg-muted">·</span>
        {nilai.pemasok} <BadgePemasok jenis={nilai.jenisPemasok} />
      </p>
      <p className="text-style-body-s text-fg-muted">Dokumen tidak bisa diubah setelah tersimpan; koreksi stok lewat opname.</p>
    </div>
  );
}

function Total({ daftar }: { daftar: BarisRingkas[] }) {
  const pcs = daftar.reduce((jumlah, d) => jumlah + (d.info.jumlahPcs ?? 0), 0);
  const beli = daftar.reduce((jumlah, d) => jumlah + (d.info.subtotalBeli ?? 0), 0);
  return (
    <div className="flex items-end justify-between gap-4 rounded-md bg-surface-subtle p-4">
      <span className="flex flex-col">
        <span className="text-style-caption text-fg-muted">
          {angka(daftar.length)} barang · {angka(pcs)} pcs
        </span>
        <span className="text-style-body-m-strong">Total beli</span>
      </span>
      <span className="text-style-h3 tabular-nums">{formatRupiah(beli)}</span>
    </div>
  );
}

/** Ringkasan sebelum simpan: dokumen tidak bisa diubah setelah tersimpan (koreksi lewat opname). */
export function RingkasanBarangMasuk({ nilai, peran, namaCabang, menyimpan, kembali, simpan }: Props): React.JSX.Element {
  const produk = useBanyakProdukBaris(nilai.baris.map((b) => b.produkId));
  const daftar: BarisRingkas[] = nilai.baris.map((b) => ({
    baris: b,
    produk: produk.get(b.produkId),
    info: infoBaris(b, produk.get(b.produkId), peran),
  }));
  const bagian = useRef<HTMLElement>(null);
  // Ringkasan menggantikan form di halaman yang sama, jadi posisi gulir lama (di bawah form) harus dipindah ke awalnya.
  // Kurung kurawal wajib: di Chrome baru scrollIntoView mengembalikan Promise, yang dikira React fungsi pembersih.
  useEffect(() => {
    bagian.current?.scrollIntoView({ block: "start" });
  }, []);
  const jumlahPengajuan = daftar.filter((d) => d.info.perluPersetujuan).length;

  return (
    <section ref={bagian} className="flex scroll-mt-18 flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6" aria-labelledby="judul-ringkasan">
      <KepalaRingkasan nilai={nilai} namaCabang={namaCabang} />
      <ul className="flex flex-col divide-y divide-border-default border-y border-border-default">
        {daftar.map((d, indeks) => (
          <ItemRingkas key={`${d.baris.produkId}-${indeks}`} {...d} />
        ))}
      </ul>
      <Total daftar={daftar} />
      {jumlahPengajuan > 0 ? (
        <p className="text-style-body-s text-fg-muted">
          {jumlahPengajuan} harga baru dikirim ke owner. Stok tetap langsung bertambah.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button type="button" variant="outline" className="h-11" onClick={kembali} disabled={menyimpan}>
          <ArrowLeftIcon aria-hidden />
          Kembali ubah
        </Button>
        <Button type="button" className="h-11" onClick={simpan} disabled={menyimpan} memuat={menyimpan}>
          {menyimpan ? null : <CheckIcon aria-hidden />}
          {menyimpan ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>
    </section>
  );
}
