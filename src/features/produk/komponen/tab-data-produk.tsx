"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { opsiJoi } from "@/lib/api";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarKategori, useUbahProduk } from "../hooks";
import { skemaProdukUbah } from "../skema";
import type { DetailProdukDto, InputProdukUbah, KategoriDto } from "../tipe";
import { terapkanGalatServer } from "./galat-form";
import { KeadaanGalat, KeadaanMemuat } from "./keadaan";
import { KolomUmumProduk, PilihKategori } from "./kolom-produk";

const KOLOM_FORM = ["nama", "kategoriId", "merek", "ukuran", "barcode", "hargaAcuan", "aktif"] as const;

type Kotor = Partial<Record<keyof InputProdukUbah, boolean>>;

function nilaiDariProduk(produk: DetailProdukDto): InputProdukUbah {
  return {
    nama: produk.nama,
    kategoriId: produk.kategori.id,
    merek: produk.merek ?? "",
    ukuran: produk.ukuran ?? "",
    barcode: produk.barcode ?? "",
    hargaAcuan: produk.hargaAcuan === null ? undefined : Number(produk.hargaAcuan),
    aktif: produk.aktif,
  };
}

/** Hanya field yang diubah pengguna yang dikirim. */
function ambilPerubahan(nilai: InputProdukUbah, kotor: Kotor): InputProdukUbah {
  const hasil: InputProdukUbah = {};
  if (kotor.nama) hasil.nama = nilai.nama;
  if (kotor.kategoriId) hasil.kategoriId = nilai.kategoriId;
  if (kotor.merek) hasil.merek = nilai.merek;
  if (kotor.ukuran) hasil.ukuran = nilai.ukuran;
  if (kotor.barcode) hasil.barcode = nilai.barcode;
  if (kotor.hargaAcuan) hasil.hargaAcuan = nilai.hargaAcuan;
  if (kotor.aktif) hasil.aktif = nilai.aktif;
  return hasil;
}

/**
 * Form ubah produk, khusus owner (admin melihat InfoDataProduk).
 * Form baru dipasang setelah daftar kategori termuat, supaya kolom kategori langsung menampilkan
 * nama kategori produk ini, bukan "Pilih kategori".
 */
export function TabDataProduk({ produk }: { produk: DetailProdukDto }) {
  const kategori = useDaftarKategori();
  if (kategori.isPending) return <KeadaanMemuat teks="Memuat kategori..." />;
  if (kategori.isError) return <KeadaanGalat pesan={pesanGalat(kategori.error)} ulangi={() => kategori.refetch()} />;

  // Kategori nonaktif tetap muncul bila sedang dipakai produk ini.
  const pilihan = kategori.data.filter((k) => k.aktif || k.id === produk.kategori.id);
  return <FormUbahProduk produk={produk} kategori={pilihan} />;
}

function FormUbahProduk({ produk, kategori }: { produk: DetailProdukDto; kategori: KategoriDto[] }) {
  const ubah = useUbahProduk(produk.id);
  const [pesan, setPesan] = useState<string | null>(null);
  const { register, handleSubmit, setError, control, formState } = useForm<InputProdukUbah>({
    resolver: joiResolver(skemaProdukUbah, opsiJoi),
    values: nilaiDariProduk(produk),
    resetOptions: { keepDirtyValues: true },
  });

  const simpan = handleSubmit(async (nilai) => {
    setPesan(null);
    const perubahan = ambilPerubahan(nilai, formState.dirtyFields);
    if (Object.keys(perubahan).length === 0) return setPesan("Belum ada perubahan.");
    try {
      await ubah.mutateAsync(perubahan);
      toast.add({ title: "Perubahan tersimpan", type: "success" });
    } catch (galat) {
      setPesan(terapkanGalatServer(galat, KOLOM_FORM, (k, isi) => setError(k, { message: isi })));
    }
  });

  const galat = formState.errors;
  return (
    <form onSubmit={simpan} noValidate className="flex flex-col gap-4">
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <Input label="Kode produk" value={produk.kode} readOnly bantuan="Kode tidak dapat diubah." />
      <KolomUmumProduk
        kolomKategori={
          <Controller
            control={control}
            name="kategoriId"
            render={({ field, fieldState }) => (
              <PilihKategori
                kategori={kategori}
                nilai={field.value}
                ganti={field.onChange}
                saatBlur={field.onBlur}
                inputRef={field.ref}
                galat={fieldState.error?.message}
              />
            )}
          />
        }
        daftar={{
          nama: register("nama"),
          merek: register("merek"),
          ukuran: register("ukuran"),
          barcode: register("barcode"),
        }}
        galat={{
          nama: galat.nama?.message,
          merek: galat.merek?.message,
          ukuran: galat.ukuran?.message,
          barcode: galat.barcode?.message,
        }}
      />
      <Input
        label="Harga acuan (Rp)"
        inputMode="numeric"
        bantuan="Mengubah harga acuan tidak mengubah harga batch yang sudah ada."
        galat={galat.hargaAcuan?.message}
        {...register("hargaAcuan", { valueAsNumber: true })}
      />
      <Controller
        control={control}
        name="aktif"
        render={({ field }) => (
          <label className="flex min-h-11 items-center gap-3">
            <Switch checked={field.value ?? false} onCheckedChange={(v) => field.onChange(v)} />
            <span className="text-style-body-m">Produk aktif</span>
          </label>
        )}
      />
      {galat.aktif?.message ? <p className="text-style-body-s text-fg-danger">{galat.aktif.message}</p> : null}
      <div className="flex justify-end">
        <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
          {formState.isSubmitting ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
