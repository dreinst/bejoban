"use client";

import { SaveIcon, SendIcon } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { angka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useHapusItem, useKirimOpname, useSimpanItem } from "../hooks";
import type { BarisOpnameDto, InputItemOpname, OpnameDetailDto } from "../tipe";
import { cocokSaringanDraf, isianDariServer, selisihIsian, type Isian, type SaringanBaris } from "../isian";
import { AlatBaris, NavigasiBaris, useSaringBaris } from "./alat-baris";
import { BarisTabelDraf, KartuDraf, type PropsBaris } from "./baris-draf";
import { TambahProduk } from "./tambah-produk";

function keInput(b: BarisOpnameDto, isian: Isian): InputItemOpname {
  return {
    produkId: b.produkId,
    stokFisik: Number(isian.stokFisik),
    alasanSelisih: isian.alasanSelisih === "" ? null : isian.alasanSelisih,
    keteranganSelisih: isian.keteranganSelisih.trim() === "" ? null : isian.keteranganSelisih,
  };
}

/** Daftar pesan dari galat 422 (per produk), atau satu pesan untuk galat lain. */
function daftarPesan(galat: unknown): string[] {
  if (galat instanceof GalatKlien && galat.detail) return Object.values(galat.detail);
  return [pesanGalat(galat)];
}

type Kemajuan = { produk: number; berselisih: number; tanpaAlasan: number; belumDisimpan: number };

function Statistik({ label, nilai, sorot }: { label: string; nilai: number; sorot?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-style-caption text-fg-muted">{label}</dt>
      <dd className={cn("text-style-h3 tabular-nums", sorot && "text-warning-fg")}>{angka(nilai)}</dd>
    </div>
  );
}

function KartuKemajuan({ k }: { k: Kemajuan }) {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-4 md:p-6">
      <Statistik label="Produk dihitung" nilai={k.produk} />
      <Statistik label="Berselisih" nilai={k.berselisih} />
      <Statistik label="Belum beralasan" nilai={k.tanpaAlasan} sorot={k.tanpaAlasan > 0} />
      <Statistik label="Belum disimpan" nilai={k.belumDisimpan} />
    </dl>
  );
}

function KotakGalatKirim({ pesan }: { pesan: string[] | null }) {
  if (!pesan) return null;
  return (
    <Alert variant="destructive">
      <AlertTitle>Opname belum bisa dikirim</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-5">
          {pesan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

type PropsBilah = { k: Kemajuan; sibuk: boolean; menyimpan: boolean; mengirim: boolean; simpan: () => void; kirim: () => void };

/** Tombol simpan dan kirim menempel di bawah layar, karena baris opname bisa ratusan. */
function BilahDraf({ k, sibuk, menyimpan, mengirim, simpan, kirim }: PropsBilah) {
  return (
    <div data-bilah-bawah className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-border-default bg-surface p-4 shadow-md sm:flex-row sm:items-center sm:justify-between md:bottom-4 md:mx-0 md:rounded-lg md:border">
      <span className="flex flex-col" aria-live="polite">
        <span className="text-style-caption text-fg-muted">
          {angka(k.produk)} produk · {angka(k.berselisih)} berselisih
        </span>
        <span className={cn("text-style-body-m-strong", k.tanpaAlasan > 0 && "text-warning-fg")}>
          {k.tanpaAlasan > 0 ? `${angka(k.tanpaAlasan)} belum beralasan` : "Semua selisih beralasan"}
          {k.belumDisimpan > 0 ? ` · ${angka(k.belumDisimpan)} belum disimpan` : ""}
        </span>
      </span>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="outline" className="h-11" disabled={sibuk} onClick={simpan}>
          <SaveIcon aria-hidden />
          {menyimpan ? "Menyimpan..." : "Simpan draf"}
        </Button>
        <Button className="h-11" disabled={sibuk || k.produk === 0} onClick={kirim}>
          <SendIcon aria-hidden />
          {mengirim ? "Mengirim..." : "Kirim ke owner"}
        </Button>
      </div>
    </div>
  );
}

function DaftarDraf({ tampil, props }: { tampil: BarisOpnameDto[]; props: (b: BarisOpnameDto) => PropsBaris }) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produk</TableHead>
              <TableHead angka>Sistem</TableHead>
              <TableHead>Fisik</TableHead>
              <TableHead angka>Selisih</TableHead>
              <TableHead>Alasan</TableHead>
              <TableHead>Keterangan</TableHead>
              <TableHead>
                <span className="sr-only">Hapus</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tampil.map((b) => (
              <BarisTabelDraf key={b.produkId} {...props(b)} />
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden">
        {tampil.map((b) => (
          <KartuDraf key={b.produkId} {...props(b)} />
        ))}
      </ul>
    </>
  );
}

/**
 * Admin mengisi stok fisik. Isian disimpan di layar sampai "Simpan draf" atau "Kirim", jadi data yang dimuat ulang
 * dari server (realtime) tidak menimpa angka yang sedang diketik.
 */
export function FormDraf({ opname }: { opname: OpnameDetailDto }): React.JSX.Element {
  const [isian, setIsian] = useState<Map<number, Isian>>(new Map());
  const [galatKirim, setGalatKirim] = useState<string[] | null>(null);
  const simpan = useSimpanItem(opname.id);
  const kirim = useKirimOpname(opname.id);
  const hapus = useHapusItem(opname.id);

  // Baris yang stok fisiknya diketik selama saringan aktif tetap tampil sampai saringan diganti (lihat cocokSaringanDraf).
  const [semat, setSemat] = useState<{ saringan: SaringanBaris | null; produkId: Set<number> }>({
    saringan: null,
    produkId: new Set(),
  });

  const isianBaris = (b: BarisOpnameDto) => isian.get(b.produkId) ?? isianDariServer(b);
  const hitung = (saringan: SaringanBaris) =>
    opname.baris.filter((b) => cocokSaringanDraf(isianBaris(b), b.stokSistem, saringan, false)).length;
  const saring = useSaringBaris(
    opname.baris,
    (b, saringan) =>
      cocokSaringanDraf(isianBaris(b), b.stokSistem, saringan, semat.saringan === saringan && semat.produkId.has(b.produkId)),
    null,
  );
  const hasil = {
    ...saring,
    saring: (v: SaringanBaris | null) => {
      setSemat({ saringan: null, produkId: new Set() });
      saring.saring(v);
    },
  };
  const barisDiubah = opname.baris.filter((b) => isian.has(b.produkId));
  const kemajuan: Kemajuan = {
    produk: opname.baris.length,
    berselisih: hitung("berselisih"),
    tanpaAlasan: hitung("tanpa-alasan"),
    belumDisimpan: barisDiubah.length,
  };

  const ubah = (produkId: number, perubahan: Partial<Isian>) => {
    const baris = opname.baris.find((b) => b.produkId === produkId);
    if (!baris) return;
    if (perubahan.stokFisik !== undefined && hasil.saringan !== null) {
      const saringan = hasil.saringan;
      setSemat((lama) => ({
        saringan,
        produkId: new Set(lama.saringan === saringan ? lama.produkId : []).add(produkId),
      }));
    }
    setIsian((lama) => new Map(lama).set(produkId, { ...(lama.get(produkId) ?? isianDariServer(baris)), ...perubahan }));
  };

  const hapusBaris = async (produkId: number) => {
    try {
      await hapus.mutateAsync(produkId);
      setIsian((lama) => {
        const baru = new Map(lama);
        baru.delete(produkId);
        return baru;
      });
    } catch (e) {
      toast.add({ title: "Produk gagal dihapus", description: pesanGalat(e), type: "error" });
    }
  };

  const simpanDraf = async (): Promise<boolean> => {
    const tidakSah = barisDiubah.filter((b) => selisihIsian(isianBaris(b), b.stokSistem) === null);
    if (tidakSah.length > 0) {
      toast.add({ title: "Periksa stok fisik", description: "Isi angka bulat 0 atau lebih.", type: "error" });
      return false;
    }
    if (barisDiubah.length === 0) return true;
    try {
      await simpan.mutateAsync(barisDiubah.map((b) => keInput(b, isianBaris(b))));
      setIsian(new Map());
      return true;
    } catch (e) {
      toast.add({ title: "Draf gagal disimpan", description: pesanGalat(e), type: "error" });
      return false;
    }
  };

  const simpanSaja = async () => {
    if (await simpanDraf()) toast.add({ title: "Draf tersimpan", type: "success" });
  };

  const kirimKeOwner = async () => {
    setGalatKirim(null);
    if (!(await simpanDraf())) return;
    try {
      await kirim.mutateAsync();
      toast.add({ title: "Opname terkirim", description: "Menunggu finalisasi owner.", type: "success" });
    } catch (e) {
      setGalatKirim(daftarPesan(e));
    }
  };

  const propsBaris = (b: BarisOpnameDto): PropsBaris => ({
    baris: b,
    isian: isianBaris(b),
    ubah,
    hapus: hapusBaris,
    sedangMenghapus: hapus.isPending,
  });

  return (
    <div className="flex flex-col gap-6">
      <TambahProduk opnameId={opname.id} />
      {opname.baris.length === 0 ? (
        <KeadaanKosong
          judul="Belum ada produk"
          keterangan="Tambahkan produk satu per satu, per kategori, atau muat semua produk cabang."
        />
      ) : (
        <>
          <KartuKemajuan k={kemajuan} />
          <section className="flex flex-col gap-3" aria-label="Baris opname">
            <AlatBaris judul="Produk" jumlah={opname.baris.length} hasil={hasil} untukDraf />
            {hasil.tampil.length === 0 ? (
              <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata lain atau pilih Semua produk." />
            ) : (
              <DaftarDraf tampil={hasil.tampil} props={propsBaris} />
            )}
            <NavigasiBaris hasil={hasil} />
          </section>
        </>
      )}
      <KotakGalatKirim pesan={galatKirim} />
      <BilahDraf
        k={kemajuan}
        sibuk={simpan.isPending || kirim.isPending}
        menyimpan={simpan.isPending}
        mengirim={kirim.isPending}
        simpan={simpanSaja}
        kirim={kirimKeOwner}
      />
    </div>
  );
}
