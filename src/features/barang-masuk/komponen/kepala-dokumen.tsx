"use client";

import { format } from "date-fns";
import type { ReactNode } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { PilihTanggal } from "@/components/ui/pilih-tanggal";
import type { PeranHarga } from "../server/hitung";
import type { JenisPemasok } from "../tipe";
import type { NilaiForm } from "./info-baris";
import { KolomPilih, type OpsiPilih } from "./kolom-pilih";

export type PilihanCabang = { id: number; nama: string };

const OPSI_JENIS: OpsiPilih<JenisPemasok>[] = [
  { value: "distributor", label: "Distributor" },
  { value: "rekanan", label: "Rekanan" },
];
const FORMAT_JAM = "HH:mm";
/** Pemisah tanggal dan jam di nilai `datetime-local` (`YYYY-MM-DDTHH:mm`) yang diterima skema. */
const PEMISAH_WAKTU = "T";

function KolomBerlabel(props: { id: string; label: string; bantuan?: string; galat?: string; children: ReactNode }) {
  const pesan = props.galat ?? props.bantuan;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={props.id} className="text-style-label-kolom text-fg-label">
        {props.label}
      </label>
      {props.children}
      {pesan ? (
        <p className={props.galat ? "text-style-body-s text-fg-danger" : "text-style-body-s text-fg-muted"}>{pesan}</p>
      ) : null}
    </div>
  );
}

function KolomCabang({ peran, cabang }: { peran: PeranHarga; cabang: PilihanCabang[] }) {
  const { control } = useFormContext<NilaiForm>();
  if (peran === "admin") {
    return <Input label="Cabang" value={cabang[0]?.nama ?? ""} readOnly className="h-11" />;
  }
  return (
    <Controller
      control={control}
      name="cabangId"
      render={({ field, fieldState }) => (
        <KolomPilih
          id="kepala-cabang"
          label="Cabang"
          placeholder="Pilih cabang"
          opsi={cabang.map((c) => ({ value: c.id, label: c.nama }))}
          nilai={field.value}
          ganti={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          galat={fieldState.error?.message}
        />
      )}
    />
  );
}

function pisahWaktu(nilai: string | undefined): { tanggal: string; jam: string } {
  if (!nilai) return { tanggal: "", jam: "" };
  const [tanggal = "", jam = ""] = nilai.split(PEMISAH_WAKTU);
  return { tanggal, jam };
}

/** Tanggal dari kalender, jam dari isian jam. Kosong berarti diterima sekarang (diisi server). */
function gabungWaktu(tanggal: string, jam: string): string | undefined {
  if (!tanggal) return undefined;
  const jamTerisi = jam || format(new Date(), FORMAT_JAM);
  return `${tanggal}${PEMISAH_WAKTU}${jamTerisi}`;
}

function KolomDiterima() {
  const { control } = useFormContext<NilaiForm>();
  return (
    <Controller
      control={control}
      name="tanggalTerima"
      render={({ field, fieldState }) => {
        const { tanggal, jam } = pisahWaktu(field.value);
        return (
          <KolomBerlabel
            id="kepala-diterima"
            label="Diterima"
            bantuan="Kosongkan bila diterima sekarang"
            galat={fieldState.error?.message}
          >
            <div className="flex gap-2">
              <PilihTanggal
                id="kepala-diterima"
                kosong="Sekarang"
                nilai={tanggal}
                ubah={(t) => field.onChange(gabungWaktu(t, jam))}
                onBlur={field.onBlur}
                ref={field.ref}
                galat={fieldState.invalid}
                bisaDikosongkan
                sampaiHariIni
                className="min-w-0 flex-1"
              />
              <Input
                type="time"
                aria-label="Jam diterima"
                value={jam}
                disabled={!tanggal}
                onChange={(e) => field.onChange(gabungWaktu(tanggal, e.target.value))}
                className="h-11 w-24 shrink-0"
              />
            </div>
          </KolomBerlabel>
        );
      }}
    />
  );
}

function KolomTanggalPesan() {
  const { control } = useFormContext<NilaiForm>();
  return (
    <Controller
      control={control}
      name="tanggalPesan"
      render={({ field, fieldState }) => (
        <KolomBerlabel id="kepala-pesan" label="Tanggal pesan (opsional)" galat={fieldState.error?.message}>
          <PilihTanggal
            id="kepala-pesan"
            kosong="Pilih tanggal"
            nilai={field.value ?? ""}
            ubah={(t) => field.onChange(t === "" ? null : t)}
            onBlur={field.onBlur}
            ref={field.ref}
            galat={fieldState.invalid}
            bisaDikosongkan
            sampaiHariIni
          />
        </KolomBerlabel>
      )}
    />
  );
}

function KolomJenis() {
  const { control } = useFormContext<NilaiForm>();
  return (
    <Controller
      control={control}
      name="jenisPemasok"
      render={({ field }) => (
        <KolomPilih
          id="kepala-jenis"
          label="Jenis pemasok"
          placeholder="Pilih jenis"
          opsi={OPSI_JENIS}
          nilai={field.value}
          ganti={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
        />
      )}
    />
  );
}

/** Header dokumen: cabang, pemasok, dan tanggal. Nomor dokumen dibuat server saat disimpan. */
export function KepalaDokumen({ peran, cabang }: { peran: PeranHarga; cabang: PilihanCabang[] }): React.JSX.Element {
  const { register, formState } = useFormContext<NilaiForm>();
  return (
    <section
      aria-labelledby="judul-dokumen"
      className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6"
    >
      <h2 id="judul-dokumen" className="text-style-h4">
        Dokumen
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KolomCabang peran={peran} cabang={cabang} />
        <Input
          label="Pemasok"
          placeholder="Nama distributor atau rekanan"
          className="h-11"
          galat={formState.errors.pemasok?.message}
          {...register("pemasok")}
        />
        <KolomJenis />
        <KolomTanggalPesan />
        <KolomDiterima />
      </div>
    </section>
  );
}
