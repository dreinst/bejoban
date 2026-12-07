"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { DAFTAR_ALASAN, LABEL_ALASAN, teksSelisih, warnaSelisih } from "../label";
import { PANJANG_KETERANGAN } from "../skema";
import type { AlasanSelisih, BarisOpnameDto } from "../tipe";

/** Isian satu baris di layar, sebelum disimpan. Stok fisik berupa teks supaya input boleh kosong sementara. */
export type Isian = { stokFisik: string; alasanSelisih: AlasanSelisih | ""; keteranganSelisih: string };

/** Kolom baris draf di layar lebar; di ponsel tiap baris menjadi kartu bertumpuk. */
export const KOLOM_DRAF =
  "md:grid md:grid-cols-[minmax(0,2fr)_5.5rem_8rem_4.5rem_10rem_minmax(0,1.5fr)_2.75rem] md:items-center md:gap-3";

export function isianDariServer(b: BarisOpnameDto): Isian {
  return {
    stokFisik: String(b.stokFisik),
    alasanSelisih: b.alasanSelisih ?? "",
    keteranganSelisih: b.keteranganSelisih ?? "",
  };
}

/** Selisih dari isian; null bila stok fisik belum berupa bilangan bulat ≥ 0. */
export function selisihIsian(isian: Isian, stokSistem: number): number | null {
  if (isian.stokFisik.trim() === "") return null;
  const fisik = Number(isian.stokFisik);
  if (!Number.isInteger(fisik) || fisik < 0) return null;
  return fisik - stokSistem;
}

function bacaAlasan(nilai: string): AlasanSelisih | "" {
  return DAFTAR_ALASAN.find((a) => a === nilai) ?? "";
}

type Props = {
  baris: BarisOpnameDto;
  isian: Isian;
  ubah: (produkId: number, perubahan: Partial<Isian>) => void;
  hapus: (produkId: number) => void;
  sedangMenghapus: boolean;
};

export function BarisDraf({ baris, isian, ubah, hapus, sedangMenghapus }: Props) {
  const selisih = selisihIsian(isian, baris.stokSistem);
  const adaSelisih = selisih !== null && selisih !== 0;
  const belumBeralasan = adaSelisih && isian.alasanSelisih === "";
  const idFisik = `fisik-${baris.produkId}`;
  const idAlasan = `alasan-${baris.produkId}`;

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 md:rounded-none md:border-0 md:border-b md:px-2 md:py-3",
        KOLOM_DRAF,
        belumBeralasan && "border-warning-line bg-warning-bg md:border-warning-line",
      )}
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-style-body-m-strong">{baris.nama}</span>
        <span className="text-style-caption text-fg-muted">
          {baris.kode} · {baris.kategori}
        </span>
      </div>
      <p className="flex justify-between text-style-body-m md:block md:text-right">
        <span className="text-fg-muted md:hidden">Stok sistem</span>
        {baris.stokSistem}
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={idFisik} className="text-style-body-s font-bold md:sr-only">
          Stok fisik
        </label>
        <Input
          id={idFisik}
          type="number"
          inputMode="numeric"
          min={0}
          className="h-12 text-right text-style-h3 md:h-10 md:text-style-body-m"
          value={isian.stokFisik}
          aria-invalid={selisih === null ? true : undefined}
          onChange={(e) => ubah(baris.produkId, { stokFisik: e.target.value })}
        />
      </div>
      <p className="flex justify-between text-style-body-m md:block md:text-right">
        <span className="text-fg-muted md:hidden">Selisih</span>
        <span className={cn("font-bold", selisih === null ? "text-fg-muted" : warnaSelisih(selisih))}>
          {selisih === null ? "-" : teksSelisih(selisih)}
        </span>
      </p>
      <div className={cn("flex flex-col gap-1.5", !adaSelisih && "max-md:hidden")}>
        <label htmlFor={idAlasan} className="text-style-body-s font-bold md:sr-only">
          Alasan selisih
        </label>
        <NativeSelect
          id={idAlasan}
          className="w-full"
          value={isian.alasanSelisih}
          disabled={!adaSelisih}
          aria-invalid={belumBeralasan ? true : undefined}
          onChange={(e) => ubah(baris.produkId, { alasanSelisih: bacaAlasan(e.target.value) })}
        >
          <NativeSelectOption value="">{adaSelisih ? "Pilih alasan" : "-"}</NativeSelectOption>
          {DAFTAR_ALASAN.map((a) => (
            <NativeSelectOption key={a} value={a}>
              {LABEL_ALASAN[a]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {belumBeralasan ? <span className="text-style-caption text-warning-fg">Alasan wajib diisi</span> : null}
      </div>
      <Input
        aria-label={`Keterangan ${baris.nama}`}
        placeholder="Keterangan (opsional)"
        maxLength={PANJANG_KETERANGAN}
        className={cn(!adaSelisih && "max-md:hidden")}
        value={isian.keteranganSelisih}
        disabled={!adaSelisih}
        onChange={(e) => ubah(baris.produkId, { keteranganSelisih: e.target.value })}
      />
      <Button
        variant="ghost"
        size="icon"
        className="self-end md:self-auto"
        aria-label={`Hapus ${baris.nama} dari opname`}
        disabled={sedangMenghapus}
        onClick={() => hapus(baris.produkId)}
      >
        <Trash2Icon className="size-4" />
      </Button>
    </li>
  );
}
