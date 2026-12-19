"use client";

import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNilaiTertunda } from "@/lib/tunda";
import { cn } from "@/lib/utils";
import { useCariProdukBarang } from "../hooks";

type Props = {
  /** Label yang tampil di tombol, misalnya "OLI-0020 · Shell HX5 Galon". */
  labelTerpilih: string | null;
  pilih: (produkId: number) => void;
  galat?: string;
  id?: string;
  /** Teks tombol saat belum ada produk terpilih. */
  labelKosong?: string;
};

/** Combobox produk barang aktif. Pencarian dilakukan di server karena produk bisa ratusan. */
export function PilihProduk({ labelTerpilih, pilih, galat, id, labelKosong = "Pilih produk" }: Props) {
  const [terbuka, setTerbuka] = useState(false);
  const [kata, setKata] = useState("");
  const q = useNilaiTertunda(kata);
  const hasil = useCariProdukBarang(q);

  const pilihProduk = (produkId: number) => {
    pilih(produkId);
    setTerbuka(false);
    setKata("");
  };

  return (
    <Popover open={terbuka} onOpenChange={setTerbuka}>
      <PopoverTrigger
        id={id}
        aria-invalid={galat ? true : undefined}
        className={cn(
          "flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-border-input bg-surface px-3 text-left text-style-body-m outline-none focus-visible:border-border-focus focus-visible:ring-[3px] focus-visible:ring-focus-ring aria-invalid:border-error-solid",
          labelTerpilih ? "text-fg" : "text-fg-muted",
        )}
      >
        <span className="truncate">{labelTerpilih ?? labelKosong}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-fg-muted" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-72 p-0">
        <Command shouldFilter={false} label="Cari produk">
          <CommandInput value={kata} onValueChange={setKata} placeholder="Cari kode, nama, merek, barcode" />
          {/* Saat papan ketik terbuka ruang di bawah tombol sempit: daftar dipendekkan supaya tidak terpotong layar.
              4rem = tinggi kotak cari di atas daftar. */}
          <CommandList className="max-h-[min(18rem,calc(var(--available-height)-4rem))]">
            <DaftarHasil hasil={hasil} pilih={pilihProduk} />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function DaftarHasil({ hasil, pilih }: { hasil: ReturnType<typeof useCariProdukBarang>; pilih: (id: number) => void }) {
  if (hasil.isPending) return <p className="px-3 py-6 text-center text-style-body-s text-fg-muted">Mencari...</p>;
  if (hasil.isError) {
    return <p className="px-3 py-6 text-center text-style-body-s text-fg-danger">Produk gagal dimuat.</p>;
  }
  return (
    <>
      <CommandEmpty>Produk tidak ditemukan.</CommandEmpty>
      {hasil.data.map((p) => (
        <CommandItem key={p.id} value={String(p.id)} onSelect={() => pilih(p.id)}>
          <span className="flex min-w-0 flex-col">
            <span className="text-style-caption text-fg-muted">{p.kode}</span>
            <span className="truncate">{p.nama}</span>
          </span>
        </CommandItem>
      ))}
    </>
  );
}
