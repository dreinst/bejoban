"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { useDetailProduk, useSegarkanMasterRealtime } from "../hooks";
import type { DetailProdukDto } from "../tipe";
import { InfoDataProduk, InfoSatuanProduk } from "./info-produk";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "./keadaan";
import { TabDataProduk } from "./tab-data-produk";
import { TabSatuanProduk } from "./tab-satuan-produk";
import { LencanaStok } from "./sel-stok";
import { TabStokBatch } from "./tab-stok-batch";

const STATUS_TIDAK_DITEMUKAN = 404;

function TautanKembali() {
  return (
    <Link href="/produk" className="w-fit text-style-body-s text-fg-muted hover:text-fg">
      &larr; Daftar produk
    </Link>
  );
}

/** Stok setiap cabang di kepala halaman, supaya terlihat tanpa membuka tab Stok & batch. */
function RingkasanStok({ produk }: { produk: DetailProdukDto }) {
  if (produk.stok.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Stok per cabang">
      {produk.stok.map((s) => (
        <li
          key={s.cabangId}
          className="flex min-h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-3 py-1.5"
        >
          <span className="text-style-body-s text-fg-muted">{s.cabang}</span>
          <span className="text-style-body-m-strong">{s.jumlah} pcs</span>
          <LencanaStok stok={s} />
        </li>
      ))}
    </ul>
  );
}

export function LayarDetailProduk({ id, peran }: { id: number; peran: Peran }) {
  useSegarkanMasterRealtime();
  const detail = useDetailProduk(id);

  if (detail.isPending) {
    return (
      <main className="flex flex-col gap-6 p-4 md:p-8">
        <TautanKembali />
        <KeadaanMemuat teks="Memuat produk..." />
      </main>
    );
  }
  if (detail.isError) {
    const tidakAda = detail.error instanceof GalatKlien && detail.error.status === STATUS_TIDAK_DITEMUKAN;
    return (
      <main className="flex flex-col gap-6 p-4 md:p-8">
        <TautanKembali />
        {tidakAda ? (
          <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Produk ini tidak ada atau alamatnya salah." />
        ) : (
          <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
        )}
      </main>
    );
  }

  const produk = detail.data;
  const barang = produk.kategori.tipe === "barang";
  const bisaKelola = peran === "owner";
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <TautanKembali />
      <KepalaHalaman
        judul={produk.nama}
        keterangan={`${produk.kode} · ${produk.kategori.nama}`}
        aksi={produk.aktif ? <Badge variant="sukses">Aktif</Badge> : <Badge variant="destructive">Nonaktif</Badge>}
      />
      {barang ? <RingkasanStok produk={produk} /> : null}
      <Tabs defaultValue="data">
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="data" className="flex-none px-3">
            Data
          </TabsTrigger>
          {barang ? (
            <TabsTrigger value="satuan" className="flex-none px-3">
              Satuan
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="stok" className="flex-none px-3">
            Stok &amp; batch
          </TabsTrigger>
        </TabsList>
        <TabsContent value="data" className="pt-4">
          {bisaKelola ? <TabDataProduk produk={produk} /> : <InfoDataProduk produk={produk} />}
        </TabsContent>
        {barang ? (
          <TabsContent value="satuan" className="pt-4">
            {bisaKelola ? <TabSatuanProduk produk={produk} /> : <InfoSatuanProduk produk={produk} />}
          </TabsContent>
        ) : null}
        <TabsContent value="stok" className="pt-4">
          <TabStokBatch produk={produk} peran={peran} />
        </TabsContent>
      </Tabs>
      <Link href="/produk" className={buttonVariants({ variant: "outline", className: "h-11 w-fit md:hidden" })}>
        Kembali ke daftar
      </Link>
    </main>
  );
}
