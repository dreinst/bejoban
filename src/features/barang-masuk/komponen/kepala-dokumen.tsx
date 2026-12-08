"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { PeranHarga } from "../server/hitung";
import type { NilaiForm } from "./info-baris";

export type PilihanCabang = { id: number; nama: string };

/** Kolom tanggal kosong dikirim sebagai tidak diisi: tanggal pesan null, tanggal terima diisi server (sekarang). */
function tanggalAtauNull(nilai: unknown): string | null {
  if (typeof nilai !== "string" || nilai === "") return null;
  return nilai;
}

function tanggalAtauKosong(nilai: unknown): string | undefined {
  if (typeof nilai !== "string" || nilai === "") return undefined;
  return nilai;
}

function angkaAtauKosong(nilai: unknown): number | undefined {
  if (nilai === "" || nilai === undefined || nilai === null) return undefined;
  return Number(nilai);
}

function KolomCabang({ peran, cabang }: { peran: PeranHarga; cabang: PilihanCabang[] }) {
  const { register, formState } = useFormContext<NilaiForm>();
  if (peran === "admin") {
    return <Input label="Cabang" value={cabang[0]?.nama ?? ""} readOnly />;
  }
  const galat = formState.errors.cabangId?.message;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="kepala-cabang" className="text-style-label-kolom text-fg-label">
        Cabang
      </label>
      <NativeSelect
        id="kepala-cabang"
        className="w-full"
        aria-invalid={galat ? true : undefined}
        {...register("cabangId", { setValueAs: angkaAtauKosong })}
      >
        <NativeSelectOption value="">Pilih cabang</NativeSelectOption>
        {cabang.map((c) => (
          <NativeSelectOption key={c.id} value={String(c.id)}>
            {c.nama}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {galat ? <p className="text-style-body-s text-fg-danger">{galat}</p> : null}
    </div>
  );
}

/** Header dokumen: cabang, pemasok, dan tanggal. Nomor dokumen dibuat server saat disimpan. */
export function KepalaDokumen({ peran, cabang }: { peran: PeranHarga; cabang: PilihanCabang[] }) {
  const { register, formState } = useFormContext<NilaiForm>();
  const galat = formState.errors;
  return (
    <section className="grid gap-4 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-2 md:p-6">
      <KolomCabang peran={peran} cabang={cabang} />
      <Input label="Pemasok" galat={galat.pemasok?.message} {...register("pemasok")} />
      <div className="flex flex-col gap-1">
        <label htmlFor="kepala-jenis" className="text-style-label-kolom text-fg-label">
          Jenis pemasok
        </label>
        <NativeSelect id="kepala-jenis" className="w-full" {...register("jenisPemasok")}>
          <NativeSelectOption value="distributor">Distributor</NativeSelectOption>
          <NativeSelectOption value="rekanan">Rekanan</NativeSelectOption>
        </NativeSelect>
      </div>
      <Input
        type="date"
        label="Tanggal pesan (opsional)"
        galat={galat.tanggalPesan?.message}
        {...register("tanggalPesan", { setValueAs: tanggalAtauNull })}
      />
      <Input
        type="datetime-local"
        label="Diterima"
        bantuan="Kosongkan bila diterima sekarang"
        galat={galat.tanggalTerima?.message}
        {...register("tanggalTerima", { setValueAs: tanggalAtauKosong })}
      />
    </section>
  );
}
