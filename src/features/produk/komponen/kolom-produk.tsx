import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { KategoriDto } from "../tipe";

export type KolomUmum = "nama" | "kategoriId" | "merek" | "ukuran" | "barcode";

type Props = {
  daftar: Record<KolomUmum, UseFormRegisterReturn>;
  galat: Partial<Record<KolomUmum, string>>;
  kategori: KategoriDto[];
};

/** Kolom yang sama di form produk baru dan form ubah produk. */
export function KolomUmumProduk({ daftar, galat, kategori }: Props) {
  return (
    <>
      <Input label="Nama produk" galat={galat.nama} {...daftar.nama} />
      <div className="flex flex-col gap-1">
        <label htmlFor="kolom-kategori" className="text-style-label-kolom text-fg-label">
          Kategori
        </label>
        <NativeSelect
          id="kolom-kategori"
          className="w-full"
          aria-invalid={galat.kategoriId ? true : undefined}
          {...daftar.kategoriId}
        >
          <NativeSelectOption value="">Pilih kategori</NativeSelectOption>
          {kategori.map((k) => (
            <NativeSelectOption key={k.id} value={String(k.id)}>
              {k.nama} ({k.tipe})
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {galat.kategoriId ? <p className="text-style-body-s text-fg-danger">{galat.kategoriId}</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Merek (opsional)" galat={galat.merek} {...daftar.merek} />
        <Input label="Ukuran (opsional)" galat={galat.ukuran} {...daftar.ukuran} />
      </div>
      <Input label="Barcode (opsional)" galat={galat.barcode} inputMode="numeric" {...daftar.barcode} />
    </>
  );
}
