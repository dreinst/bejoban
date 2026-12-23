"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { opsiJoi } from "@/lib/api";
import { useSatuanMaster, useSimpanSatuanProduk } from "../hooks";
import { NAMA_SATUAN_DASAR } from "../server/satuan";
import { skemaFormSatuanProduk } from "../skema";
import type { BarisSatuanProduk, DetailProdukDto } from "../tipe";
import { terapkanGalatServer } from "./galat-form";

const BARIS_TERBANYAK = 5;

type FormSatuan = { satuan: BarisSatuanProduk[] };
type PilihanSatuan = { id: number; nama: string; isiTetap: number | null };

/** Satuan master aktif, ditambah satuan yang sudah dipakai produk ini walau masternya sudah nonaktif. */
function gabungPilihan(master: PilihanSatuan[], produk: DetailProdukDto): Map<number, PilihanSatuan> {
  const hasil = new Map(master.map((m) => [m.id, m]));
  for (const s of produk.satuan) {
    if (!hasil.has(s.satuanId)) hasil.set(s.satuanId, { id: s.satuanId, nama: s.nama, isiTetap: s.isiTetap });
  }
  return hasil;
}

function nilaiDariProduk(produk: DetailProdukDto): FormSatuan {
  return { satuan: produk.satuan.map((s) => ({ satuanId: s.satuanId, isi: s.isi, aktif: s.aktif })) };
}

function PilihSatuan(props: {
  pilihan: Map<number, PilihanSatuan>;
  nilai: number;
  ganti: (satuanId: number) => void;
  saatBlur: () => void;
}) {
  const daftar = [...props.pilihan.values()].map((p) => ({ value: p.id, label: p.nama }));
  return (
    <Select items={daftar} value={props.nilai} onValueChange={(v) => (v === null ? undefined : props.ganti(v))}>
      <SelectTrigger aria-label="Satuan" onBlur={props.saatBlur} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {daftar.map((p) => (
          <SelectItem key={p.value} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function BarisSatuan(props: {
  form: UseFormReturn<FormSatuan>;
  indeks: number;
  pilihan: Map<number, PilihanSatuan>;
  hapus: () => void;
}) {
  const { register, control, setValue, formState } = props.form;
  const satuan = props.pilihan.get(useWatch({ control, name: `satuan.${props.indeks}.satuanId` }));
  const isiTetap = satuan?.isiTetap ?? null;
  const pcs = satuan?.nama === NAMA_SATUAN_DASAR;
  const galat = formState.errors.satuan?.[props.indeks];

  // Satuan berisi tetap (lusin 12) langsung mengisi kolom isi.
  const saatGantiSatuan = (satuanId: number) => {
    const baru = props.pilihan.get(satuanId);
    if (baru?.isiTetap) setValue(`satuan.${props.indeks}.isi`, baru.isiTetap);
  };

  return (
    <li className="grid grid-cols-[1fr_1fr] items-start gap-3 rounded-lg border border-border-default p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
      {pcs ? (
        // Pcs wajib dan tetap: tampil sebagai teks, nilainya tetap ada di state form.
        <span className="flex h-10 items-center px-1 text-style-body-m-strong">{NAMA_SATUAN_DASAR}</span>
      ) : (
        <Controller
          control={control}
          name={`satuan.${props.indeks}.satuanId`}
          render={({ field }) => (
            <PilihSatuan
              pilihan={props.pilihan}
              nilai={field.value}
              ganti={(satuanId) => {
                field.onChange(satuanId);
                saatGantiSatuan(satuanId);
              }}
              saatBlur={field.onBlur}
            />
          )}
        />
      )}
      <Input
        aria-label="Isi (pcs)"
        inputMode="numeric"
        readOnly={isiTetap !== null}
        galat={galat?.isi?.message}
        bantuan={isiTetap !== null ? `Selalu ${isiTetap} pcs` : "Isi dalam pcs"}
        {...register(`satuan.${props.indeks}.isi`, { valueAsNumber: true })}
      />
      <Controller
        control={control}
        name={`satuan.${props.indeks}.aktif`}
        render={({ field }) => (
          <label className="flex min-h-11 items-center gap-2">
            <Switch checked={field.value} disabled={pcs} onCheckedChange={(v) => field.onChange(v)} />
            <span className="text-style-body-s">Aktif</span>
          </label>
        )}
      />
      <Button type="button" variant="ghost" className="h-11" disabled={pcs} onClick={props.hapus}>
        Hapus
      </Button>
    </li>
  );
}

/** Form satuan produk, khusus owner (admin melihat InfoSatuanProduk). */
export function TabSatuanProduk({ produk }: { produk: DetailProdukDto }) {
  const master = useSatuanMaster();
  const simpan = useSimpanSatuanProduk(produk.id);
  const [pesan, setPesan] = useState<string | null>(null);
  const form = useForm<FormSatuan>({
    resolver: joiResolver(skemaFormSatuanProduk, opsiJoi),
    values: nilaiDariProduk(produk),
    resetOptions: { keepDirtyValues: true },
  });
  const baris = useFieldArray({ control: form.control, name: "satuan" });
  const pilihan = gabungPilihan(master.data ?? [], produk);
  const isiForm = useWatch({ control: form.control, name: "satuan" });
  const belumDipakai = [...pilihan.values()].find((p) => !isiForm.some((b) => b.satuanId === p.id));

  const kirim = form.handleSubmit(async (nilai) => {
    setPesan(null);
    try {
      await simpan.mutateAsync(nilai.satuan);
      toast.add({ title: "Satuan tersimpan", type: "success" });
    } catch (galat) {
      const kolom = nilai.satuan.map((_, i) => `${i}.isi`);
      const setel = (k: string, isi: string) =>
        form.setError(`satuan.${Number(k.split(".")[0])}.isi`, { message: isi });
      setPesan(terapkanGalatServer(galat, kolom, setel));
    }
  });

  const tambah = () => {
    if (!belumDipakai) return;
    baris.append({ satuanId: belumDipakai.id, isi: belumDipakai.isiTetap ?? 2, aktif: true });
  };

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <p className="text-style-body-s text-fg-muted">
        Stok selalu dihitung dalam pcs. Lusin dan karton hanya untuk input barang masuk dan tampilan. Mengubah isi
        hanya berlaku untuk barang masuk berikutnya.
      </p>
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <ul className="flex flex-col gap-3">
        {baris.fields.map((f, i) => (
          <BarisSatuan key={f.id} form={form} indeks={i} pilihan={pilihan} hapus={() => baris.remove(i)} />
        ))}
      </ul>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled={!belumDipakai || baris.fields.length >= BARIS_TERBANYAK}
          onClick={tambah}
        >
          Tambah satuan
        </Button>
        <Button type="submit" className="h-11" memuat={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Menyimpan..." : "Simpan satuan"}
        </Button>
      </div>
    </form>
  );
}
