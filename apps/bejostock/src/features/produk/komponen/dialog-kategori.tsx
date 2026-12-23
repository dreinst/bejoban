"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { opsiJoi } from "@/lib/api";
import { useBuatKategori, useUbahKategori } from "../hooks";
import { skemaKategoriBaru } from "../skema";
import type { InputKategoriBaru, InputKategoriUbah, KategoriDto, TipeKategori } from "../tipe";
import { terapkanGalatServer } from "./galat-form";

const KOLOM_FORM = ["nama", "tipe"] as const;

const PILIHAN_TIPE: { value: TipeKategori; label: string }[] = [
  { value: "barang", label: "Barang (memakai stok)" },
  { value: "jasa", label: "Jasa (tanpa stok)" },
];

type Props = { buka: boolean; tutup: () => void; kategori: KategoriDto | null };

function nilaiAwal(kategori: KategoriDto | null): InputKategoriBaru {
  if (!kategori) return { nama: "", tipe: "barang" };
  return { nama: kategori.nama, tipe: kategori.tipe };
}

/**
 * Field yang berbeda dari kategori semula. Dibandingkan dengan nilai awal, bukan `formState.dirtyFields`:
 * dirtyFields hanya terisi kalau dibaca saat render, sehingga sebelumnya perubahan tidak pernah terkirim.
 */
function perubahanKategori(kategori: KategoriDto, nilai: InputKategoriBaru): InputKategoriUbah {
  const awal = nilaiAwal(kategori);
  const perubahan: InputKategoriUbah = {};
  if (nilai.nama !== awal.nama) perubahan.nama = nilai.nama;
  if (nilai.tipe !== awal.tipe) perubahan.tipe = nilai.tipe;
  return perubahan;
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
  const { register, handleSubmit, setError, control, formState } = useForm<InputKategoriBaru>({
    resolver: joiResolver(skemaKategoriBaru, opsiJoi),
    defaultValues: nilaiAwal(kategori),
  });
  const tipeTerkunci = kategori !== null && kategori.jumlahProduk > 0;
  // Popup pilihan tipe dipasang di dalam form: Dialog modal menolak klik pada elemen di luar dirinya,
  // sehingga popup yang dipasang di <body> bisa dibuka tetapi pilihannya tidak bisa diklik.
  const wadahPilihan = useRef<HTMLFormElement>(null);

  const simpan = handleSubmit(async (nilai) => {
    setPesan(null);
    try {
      if (kategori) {
        const perubahan = perubahanKategori(kategori, nilai);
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
    <form ref={wadahPilihan} onSubmit={simpan} noValidate className="flex flex-col gap-4">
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
          <Controller
            control={control}
            name="tipe"
            render={({ field }) => (
              <Select
                items={PILIHAN_TIPE}
                value={field.value}
                onValueChange={(v) => (v === null ? undefined : field.onChange(v))}
                inputRef={field.ref}
              >
                <SelectTrigger id="kolom-tipe" onBlur={field.onBlur} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent container={wadahPilihan}>
                  {PILIHAN_TIPE.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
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
