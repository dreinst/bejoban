import type { ReactNode, Ref } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { KategoriDto } from "../tipe";
import { LencanaTipe } from "./daftar-kategori";

export type KolomUmum = "nama" | "kategoriId" | "merek" | "ukuran" | "barcode";

const ID_KOLOM_KATEGORI = "kolom-kategori";

type PropsKategori = {
  kategori: KategoriDto[];
  nilai: number | undefined;
  ganti: (kategoriId: number) => void;
  saatBlur: () => void;
  inputRef: Ref<HTMLInputElement>;
  galat: string | undefined;
};

function LabelKategori({ kategori }: { kategori: KategoriDto }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate">{kategori.nama}</span>
      <LencanaTipe tipe={kategori.tipe} />
    </span>
  );
}

/** Pilihan kategori untuk dipasang lewat <Controller name="kategoriId">. */
export function PilihKategori({ kategori, nilai, ganti, saatBlur, inputRef, galat }: PropsKategori) {
  // Label berupa elemen supaya badge tipe juga tampil di kolom setelah dipilih, bukan hanya di daftar.
  const pilihan = kategori.map((k) => ({ value: k.id, label: <LabelKategori kategori={k} /> }));
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={ID_KOLOM_KATEGORI} className="text-style-label-kolom text-fg-label">
        Kategori
      </label>
      <Select
        items={pilihan}
        value={nilai ?? null}
        onValueChange={(v) => (v === null ? undefined : ganti(v))}
        inputRef={inputRef}
      >
        <SelectTrigger id={ID_KOLOM_KATEGORI} aria-invalid={galat ? true : undefined} onBlur={saatBlur} className="w-full">
          <SelectValue placeholder="Pilih kategori" />
        </SelectTrigger>
        <SelectContent>
          {pilihan.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {galat ? <p className="text-style-body-s text-fg-danger">{galat}</p> : null}
    </div>
  );
}

type Props = {
  daftar: Record<Exclude<KolomUmum, "kategoriId">, UseFormRegisterReturn>;
  galat: Partial<Record<Exclude<KolomUmum, "kategoriId">, string>>;
  /** Kolom kategori sudah terpasang ke form, biasanya <Controller> berisi <PilihKategori>. */
  kolomKategori: ReactNode;
};

/** Kolom yang sama di form produk baru dan form ubah produk. */
export function KolomUmumProduk({ daftar, galat, kolomKategori }: Props) {
  return (
    <>
      <Input label="Nama produk" galat={galat.nama} {...daftar.nama} />
      {kolomKategori}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Merek (opsional)" galat={galat.merek} {...daftar.merek} />
        <Input label="Ukuran (opsional)" galat={galat.ukuran} {...daftar.ukuran} />
      </div>
      <Input label="Barcode (opsional)" galat={galat.barcode} inputMode="numeric" {...daftar.barcode} />
    </>
  );
}
