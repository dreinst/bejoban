"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { KeadaanKosong } from "@/features/produk/komponen/keadaan";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import { useHapusItem, useKirimOpname, useSimpanItem } from "../hooks";
import type { BarisOpnameDto, InputItemOpname, OpnameDetailDto } from "../tipe";
import { BarisDraf, isianDariServer, KOLOM_DRAF, selisihIsian, type Isian } from "./baris-draf";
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

function KepalaKolom() {
  return (
    <div className={cn("hidden border-b border-border-default px-2 pb-2 text-style-label-kolom text-fg-muted", KOLOM_DRAF)}>
      <span>Produk</span>
      <span className="text-right">Sistem</span>
      <span>Fisik</span>
      <span className="text-right">Selisih</span>
      <span>Alasan</span>
      <span>Keterangan</span>
      <span className="sr-only">Hapus</span>
    </div>
  );
}

/**
 * Admin mengisi stok fisik. Isian disimpan di layar sampai "Simpan draf" atau "Kirim", jadi data yang dimuat ulang
 * dari server (realtime) tidak menimpa angka yang sedang diketik.
 */
export function FormDraf({ opname }: { opname: OpnameDetailDto }) {
  const [isian, setIsian] = useState<Map<number, Isian>>(new Map());
  const [galatKirim, setGalatKirim] = useState<string[] | null>(null);
  const simpan = useSimpanItem(opname.id);
  const kirim = useKirimOpname(opname.id);
  const hapus = useHapusItem(opname.id);

  const isianBaris = (b: BarisOpnameDto) => isian.get(b.produkId) ?? isianDariServer(b);
  const barisDiubah = opname.baris.filter((b) => isian.has(b.produkId));
  const sedangSibuk = simpan.isPending || kirim.isPending;

  const ubah = (produkId: number, perubahan: Partial<Isian>) => {
    const baris = opname.baris.find((b) => b.produkId === produkId);
    if (!baris) return;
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

  return (
    <div className="flex flex-col gap-6">
      <TambahProduk opnameId={opname.id} />
      {opname.baris.length === 0 ? (
        <KeadaanKosong
          judul="Belum ada produk"
          keterangan="Tambahkan produk satu per satu, per kategori, atau muat semua produk cabang."
        />
      ) : (
        <section className="flex flex-col gap-2" aria-label="Baris opname">
          <KepalaKolom />
          <ul className="flex flex-col gap-3 md:gap-0">
            {opname.baris.map((b) => (
              <BarisDraf
                key={b.produkId}
                baris={b}
                isian={isianBaris(b)}
                ubah={ubah}
                hapus={hapusBaris}
                sedangMenghapus={hapus.isPending}
              />
            ))}
          </ul>
        </section>
      )}
      {galatKirim ? (
        <Alert variant="destructive">
          <AlertTitle>Opname belum bisa dikirim</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-5">
              {galatKirim.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {barisDiubah.length > 0 ? (
          <span className="text-style-body-s text-fg-muted">{barisDiubah.length} baris belum disimpan</span>
        ) : null}
        <Button variant="outline" className="h-11" disabled={sedangSibuk} onClick={simpanSaja}>
          {simpan.isPending ? "Menyimpan..." : "Simpan draf"}
        </Button>
        <Button className="h-11" disabled={sedangSibuk || opname.baris.length === 0} onClick={kirimKeOwner}>
          {kirim.isPending ? "Mengirim..." : "Kirim ke owner"}
        </Button>
      </div>
    </div>
  );
}
