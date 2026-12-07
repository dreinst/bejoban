"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import { PilihProduk } from "@/features/barang-masuk/komponen/pilih-produk";
import { useDaftarKategori } from "@/features/produk/hooks";
import { pesanGalat } from "@/lib/api-klien";
import { useMuatProduk } from "../hooks";
import type { HasilMuatProduk, InputMuatProduk } from "../tipe";

function teksHasil(hasil: HasilMuatProduk): string {
  if (hasil.ditambah === 0) return "Semua produk itu sudah ada di opname.";
  const lewati = hasil.dilewati > 0 ? `, ${hasil.dilewati} sudah ada` : "";
  return `${hasil.ditambah} produk ditambahkan${lewati}.`;
}

/** Tambah baris: satu produk, satu kategori, atau semua produk barang aktif. Stok sistem diisi server. */
export function TambahProduk({ opnameId }: { opnameId: number }) {
  const muat = useMuatProduk(opnameId);
  const kategori = useDaftarKategori(true);
  const [kategoriId, setKategoriId] = useState("");
  const kategoriBarang = (kategori.data ?? []).filter((k) => k.tipe === "barang");

  const jalankan = async (input: InputMuatProduk) => {
    try {
      const hasil = await muat.mutateAsync(input);
      toast.add({ title: "Produk dimuat", description: teksHasil(hasil), type: "success" });
    } catch (e) {
      toast.add({ title: "Produk gagal dimuat", description: pesanGalat(e), type: "error" });
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4">
      <h2 className="text-style-h3">Tambah produk</h2>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tambah-satu" className="text-style-body-s font-bold">
            Satu produk
          </label>
          <PilihProduk id="tambah-satu" labelTerpilih={null} pilih={(produkId) => jalankan({ produkId })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tambah-kategori" className="text-style-body-s font-bold">
            Per kategori
          </label>
          <div className="flex gap-2">
            <NativeSelect
              id="tambah-kategori"
              className="w-full"
              value={kategoriId}
              disabled={kategori.isPending}
              onChange={(e) => setKategoriId(e.target.value)}
            >
              <NativeSelectOption value="">Pilih kategori</NativeSelectOption>
              {kategoriBarang.map((k) => (
                <NativeSelectOption key={k.id} value={String(k.id)}>
                  {k.nama}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              disabled={kategoriId === "" || muat.isPending}
              onClick={() => jalankan({ kategoriId: Number(kategoriId) })}
            >
              Muat
            </Button>
          </div>
        </div>
        <Button variant="outline" className="h-10" disabled={muat.isPending} onClick={() => jalankan({ semua: true })}>
          Muat semua produk cabang
        </Button>
      </div>
    </section>
  );
}
