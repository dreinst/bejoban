"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { useState } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { Peran } from "@/features/auth/peran";
import { opsiJoi } from "@/lib/api";
import { formatRupiah } from "@/lib/rupiah";
import { useDaftarKategori, useUbahProduk } from "../hooks";
import { skemaProdukUbah } from "../skema";
import type { DetailProdukDto, InputProdukUbah } from "../tipe";
import { terapkanGalatServer } from "./galat-form";
import { KolomUmumProduk } from "./kolom-produk";

const KOLOM_FORM = ["nama", "kategoriId", "merek", "ukuran", "barcode", "hargaAcuan", "aktif"] as const;

type Kotor = Partial<Record<keyof InputProdukUbah, boolean>>;

function nilaiDariProduk(produk: DetailProdukDto, peran: Peran): InputProdukUbah {
  const umum = {
    nama: produk.nama,
    kategoriId: produk.kategori.id,
    merek: produk.merek ?? "",
    ukuran: produk.ukuran ?? "",
    barcode: produk.barcode ?? "",
  };
  // Admin tidak mengirim harga acuan dan status sama sekali (server menolak dengan 403).
  if (peran !== "owner") return umum;
  const hargaAcuan = produk.hargaAcuan === null ? undefined : Number(produk.hargaAcuan);
  return { ...umum, hargaAcuan, aktif: produk.aktif };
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

function KolomKhususOwner(props: { peran: Peran; produk: DetailProdukDto; control: Control<InputProdukUbah> }) {
  if (props.peran !== "owner") {
    return (
      <div className="flex flex-col gap-1 rounded-md bg-surface-subtle p-3">
        <span className="text-style-label-kolom text-fg-label">Harga acuan dan status</span>
        <span className="text-style-body-m">
          {props.produk.hargaAcuan === null ? "–" : formatRupiah(props.produk.hargaAcuan)} ·{" "}
          {props.produk.aktif ? "Aktif" : "Nonaktif"}
        </span>
        <span className="text-style-body-s text-fg-muted">Hanya owner yang dapat mengubah harga acuan dan status.</span>
      </div>
    );
  }
  return (
    <Controller
      control={props.control}
      name="aktif"
      render={({ field }) => (
        <label className="flex min-h-11 items-center gap-3">
          <Switch checked={field.value ?? false} onCheckedChange={(v) => field.onChange(v)} />
          <span className="text-style-body-m">Produk aktif</span>
        </label>
      )}
    />
  );
}

export function TabDataProduk({ produk, peran }: { produk: DetailProdukDto; peran: Peran }) {
  const kategori = useDaftarKategori();
  const ubah = useUbahProduk(produk.id);
  const [pesan, setPesan] = useState<string | null>(null);
  const { register, handleSubmit, setError, control, formState } = useForm<InputProdukUbah>({
    resolver: joiResolver(skemaProdukUbah, opsiJoi),
    values: nilaiDariProduk(produk, peran),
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

  // Kategori nonaktif tetap muncul bila sedang dipakai produk ini.
  const pilihan = (kategori.data ?? []).filter((k) => k.aktif || k.id === produk.kategori.id);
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
        kategori={pilihan}
        daftar={{
          nama: register("nama"),
          kategoriId: register("kategoriId", { valueAsNumber: true }),
          merek: register("merek"),
          ukuran: register("ukuran"),
          barcode: register("barcode"),
        }}
        galat={{
          nama: galat.nama?.message,
          kategoriId: galat.kategoriId?.message,
          merek: galat.merek?.message,
          ukuran: galat.ukuran?.message,
          barcode: galat.barcode?.message,
        }}
      />
      {peran === "owner" ? (
        <Input
          label="Harga acuan (Rp)"
          inputMode="numeric"
          bantuan="Mengubah harga acuan tidak mengubah harga batch yang sudah ada."
          galat={galat.hargaAcuan?.message}
          {...register("hargaAcuan", { valueAsNumber: true })}
        />
      ) : null}
      <KolomKhususOwner peran={peran} produk={produk} control={control} />
      {galat.aktif?.message ? <p className="text-style-body-s text-fg-danger">{galat.aktif.message}</p> : null}
      <div className="flex justify-end">
        <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
          {formState.isSubmitting ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
