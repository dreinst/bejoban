"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { useDetailProduk, useSegarkanMasterRealtime } from "../hooks";
import { InfoDataProduk, InfoSatuanProduk } from "./info-produk";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "./keadaan";
import { TabDataProduk } from "./tab-data-produk";
import { TabSatuanProduk } from "./tab-satuan-produk";
import { TabStokBatch } from "./tab-stok-batch";

const STATUS_TIDAK_DITEMUKAN = 404;

function TautanKembali() {
  return (
    <Link href="/produk" className="w-fit text-style-body-s text-fg-muted hover:text-fg">
      &larr; Daftar produk
    </Link>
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
        aksi={produk.aktif ? null : <Badge variant="outline">Nonaktif</Badge>}
      />
      <Tabs defaultValue="data">
        <TabsList variant="line" className="w-full justify-start overflow-x-auto group-data-horizontal/tabs:h-11">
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
