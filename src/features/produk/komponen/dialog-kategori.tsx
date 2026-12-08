"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import { opsiJoi } from "@/lib/api";
import { useBuatKategori, useUbahKategori } from "../hooks";
import { skemaKategoriBaru } from "../skema";
import type { InputKategoriBaru, InputKategoriUbah, KategoriDto } from "../tipe";
import { terapkanGalatServer } from "./galat-form";

const KOLOM_FORM = ["nama", "tipe"] as const;

type Props = { buka: boolean; tutup: () => void; kategori: KategoriDto | null };

function nilaiAwal(kategori: KategoriDto | null): InputKategoriBaru {
  if (!kategori) return { nama: "", tipe: "barang" };
  return { nama: kategori.nama, tipe: kategori.tipe };
}

/** Dialog tambah kategori (kategori null) atau ubah kategori. */
export function DialogKategori({ buka, tutup, kategori }: Props) {
  return (
    <Dialog open={buka} onOpenChange={(terbuka) => (terbuka ? undefined : tutup())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kategori ? "Ubah kategori" : "Tambah kategori"}</DialogTitle>
          <DialogDescription>Kategori barang memakai stok, kategori jasa tidak.</DialogDescription>
        </DialogHeader>
        {buka ? <FormKategori key={kategori?.id ?? "baru"} kategori={kategori} selesai={tutup} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function FormKategori({ kategori, selesai }: { kategori: KategoriDto | null; selesai: () => void }) {
  const buat = useBuatKategori();
  const ubah = useUbahKategori();
  const [pesan, setPesan] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<InputKategoriBaru>({
    resolver: joiResolver(skemaKategoriBaru, opsiJoi),
    defaultValues: nilaiAwal(kategori),
  });
  const tipeTerkunci = kategori !== null && kategori.jumlahProduk > 0;

  const simpan = handleSubmit(async (nilai) => {
    setPesan(null);
    try {
      if (kategori) {
        const perubahan: InputKategoriUbah = {};
        if (formState.dirtyFields.nama) perubahan.nama = nilai.nama;
        if (formState.dirtyFields.tipe) perubahan.tipe = nilai.tipe;
        if (Object.keys(perubahan).length > 0) await ubah.mutateAsync({ id: kategori.id, ...perubahan });
      } else {
        await buat.mutateAsync(nilai);
      }
      toast.add({ title: "Kategori tersimpan", description: nilai.nama, type: "success" });
      selesai();
    } catch (galat) {
      setPesan(terapkanGalatServer(galat, KOLOM_FORM, (k, isi) => setError(k, { message: isi })));
    }
  });

  return (
    <form onSubmit={simpan} noValidate className="flex flex-col gap-4">
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <Input label="Nama kategori" galat={formState.errors.nama?.message} {...register("nama")} />
      {tipeTerkunci ? (
        <p className="text-style-body-s text-fg-muted">
          Tipe {kategori.tipe} tidak bisa diubah karena kategori sudah punya {kategori.jumlahProduk} produk.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor="kolom-tipe" className="text-style-label-kolom text-fg-label">
            Tipe
          </label>
          <NativeSelect id="kolom-tipe" className="w-full" {...register("tipe")}>
            <NativeSelectOption value="barang">Barang (memakai stok)</NativeSelectOption>
            <NativeSelectOption value="jasa">Jasa (tanpa stok)</NativeSelectOption>
          </NativeSelect>
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" onClick={selesai}>
          Batal
        </Button>
        <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
          {formState.isSubmitting ? "Menyimpan..." : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
