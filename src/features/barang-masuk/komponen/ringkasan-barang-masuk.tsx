"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/rupiah";
import { useBanyakProdukBaris } from "../hooks";
import type { PeranHarga } from "../server/hitung";
import type { InputBarangMasuk } from "../tipe";
import { infoBaris } from "./info-baris";

type Props = {
  nilai: InputBarangMasuk;
  peran: PeranHarga;
  namaCabang: string;
  menyimpan: boolean;
  kembali: () => void;
  simpan: () => void;
};

/** Ringkasan sebelum simpan: dokumen tidak bisa diubah setelah tersimpan (koreksi lewat opname). */
export function RingkasanBarangMasuk({ nilai, peran, namaCabang, menyimpan, kembali, simpan }: Props) {
  const produk = useBanyakProdukBaris(nilai.baris.map((b) => b.produkId));
  const info = nilai.baris.map((b) => ({ baris: b, produk: produk.get(b.produkId), info: infoBaris(b, produk.get(b.produkId), peran) }));
  const totalPcs = info.reduce((total, i) => total + (i.info.jumlahPcs ?? 0), 0);
  const jumlahPengajuan = info.filter((i) => i.info.perluPersetujuan).length;

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6" aria-labelledby="judul-ringkasan">
      <div className="flex flex-col gap-1">
        <h2 id="judul-ringkasan" className="text-style-h2">
          Periksa sebelum menyimpan
        </h2>
        <p className="text-style-body-s text-fg-muted">
          {nilai.pemasok} · {namaCabang} · {nilai.baris.length} barang · {totalPcs} pcs. Dokumen tidak bisa diubah setelah
          tersimpan.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-border-default">
        {info.map(({ baris, produk: p, info: i }) => (
          <li key={baris.produkId} className="flex flex-col gap-1 py-3">
            <span className="text-style-body-m-strong">{p ? `${p.kode} · ${p.nama}` : `Produk ${baris.produkId}`}</span>
            <span className="text-style-body-s text-fg-muted">
              {i.jumlahPcs ?? "?"} pcs · beli {i.hargaBeliPcs === null ? "?" : formatRupiah(i.hargaBeliPcs)} per pcs · jual{" "}
              {i.hargaBatch === null ? "?" : formatRupiah(i.hargaBatch)}
            </span>
            {i.perluPersetujuan ? (
              <span>
                <Badge variant="peringatan">Harga {formatRupiah(baris.hargaJual)} menunggu persetujuan owner</Badge>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {jumlahPengajuan > 0 ? (
        <p className="text-style-body-s text-fg-muted">
          {jumlahPengajuan} harga baru dikirim ke owner. Stok tetap langsung bertambah.
        </p>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11" onClick={kembali} disabled={menyimpan}>
          Kembali ubah
        </Button>
        <Button type="button" className="h-11" onClick={simpan} disabled={menyimpan} memuat={menyimpan}>
          {menyimpan ? "Menyimpan…" : "Simpan barang masuk"}
        </Button>
      </div>
    </section>
  );
}
