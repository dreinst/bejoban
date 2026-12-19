"use client";

import { Trash2Icon } from "lucide-react";
import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputRupiah } from "@/components/ui/input-rupiah";
import { angka } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import { useProdukBaris, type ProdukBaris } from "../hooks";
import type { PeranHarga } from "../server/hitung";
import { infoBaris, type InfoBaris, type NilaiForm } from "./info-baris";
import { KolomPilih } from "./kolom-pilih";
import { PilihProduk } from "./pilih-produk";

type Props = { indeks: number; peran: PeranHarga; hapus: (() => void) | null };
type NamaHarga = "hargaBeliSatuan" | "hargaJual";

/** Kolom angka: kosong menjadi undefined supaya Joi memberi pesan "wajib diisi", bukan "harus angka". */
function keAngka(nilai: unknown): number | undefined {
  if (nilai === "" || nilai === null || nilai === undefined) return undefined;
  return Number(nilai);
}

function labelProduk(produk: ProdukBaris | undefined): string | null {
  if (!produk) return null;
  return `${produk.kode} · ${produk.nama}`;
}

/** Saat produk dipilih, isi satuan pcs dan harga jual = harga acuan bila kolomnya masih kosong. */
function useIsiAwalBaris(indeks: number, produk: ProdukBaris | undefined): void {
  const { getValues, setValue } = useFormContext<NilaiForm>();
  useEffect(() => {
    if (!produk) return;
    const baris = getValues(`baris.${indeks}`);
    const pcs = produk.satuan.find((s) => s.isi === 1);
    if (baris.satuanId === undefined && pcs) setValue(`baris.${indeks}.satuanId`, pcs.satuanId);
    if (baris.hargaJual === undefined && produk.hargaAcuan) {
      setValue(`baris.${indeks}.hargaJual`, Number(produk.hargaAcuan));
    }
  }, [produk, indeks, getValues, setValue]);
}

function KepalaKartu({ indeks, hapus }: { indeks: number; hapus: (() => void) | null }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-style-body-m-strong">
        <span
          aria-hidden
          className="flex size-6 items-center justify-center rounded-full bg-surface-subtle text-style-caption tabular-nums"
        >
          {indeks + 1}
        </span>
        Barang {indeks + 1}
      </span>
      {hapus ? (
        <Button type="button" variant="ghost" size="icon" className="size-11 text-fg-muted" onClick={hapus} aria-label={`Hapus barang ${indeks + 1}`}>
          <Trash2Icon />
        </Button>
      ) : null}
    </div>
  );
}

export function BarisBarangMasuk({ indeks, peran, hapus }: Props): React.JSX.Element {
  const { register, setValue, control, formState } = useFormContext<NilaiForm>();
  const baris = useWatch({ control, name: `baris.${indeks}` });
  const produk = useProdukBaris(baris.produkId ?? null);
  useIsiAwalBaris(indeks, produk.data);
  const info = infoBaris(baris, produk.data, peran);
  const galat = formState.errors.baris?.[indeks];

  const pilihProduk = (produkId: number) => {
    setValue(`baris.${indeks}.produkId`, produkId, { shouldValidate: formState.isSubmitted });
    setValue(`baris.${indeks}.satuanId`, undefined);
    setValue(`baris.${indeks}.hargaJual`, undefined);
  };

  return (
    <li className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-5">
      <KepalaKartu indeks={indeks} hapus={hapus} />
      <KolomProduk
        id={`baris-${indeks}-produk`}
        label={labelProduk(produk.data)}
        pilih={pilihProduk}
        galat={galat?.produkId?.message ?? galat?.message}
      />
      <KolomAngka indeks={indeks} produk={produk.data} info={info} />
      {info.perluPersetujuan ? (
        <Input
          label="Alasan harga baru (opsional)"
          placeholder="Misalnya: harga distributor naik"
          className="h-11"
          galat={galat?.alasanHarga?.message}
          {...register(`baris.${indeks}.alasanHarga`)}
        />
      ) : null}
      <KakiKartu info={info} />
    </li>
  );
}

function KolomSatuan({ indeks, produk }: { indeks: number; produk: ProdukBaris | undefined }) {
  const { control } = useFormContext<NilaiForm>();
  const opsi = (produk?.satuan ?? []).map((s) => ({ value: s.satuanId, label: `${s.nama} (isi ${s.isi})` }));
  return (
    <Controller
      control={control}
      name={`baris.${indeks}.satuanId`}
      render={({ field, fieldState }) => (
        <KolomPilih
          id={`baris-${indeks}-satuan`}
          label="Satuan"
          placeholder={produk ? "Pilih satuan" : "Pilih produk dulu"}
          opsi={opsi}
          nilai={field.value}
          ganti={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          disabled={!produk}
          galat={fieldState.error?.message}
        />
      )}
    />
  );
}

function KolomHarga(props: { indeks: number; nama: NamaHarga; label: string; bantuan?: string }) {
  const { control } = useFormContext<NilaiForm>();
  return (
    <Controller
      control={control}
      name={`baris.${props.indeks}.${props.nama}`}
      render={({ field, fieldState }) => (
        <InputRupiah
          label={props.label}
          bantuan={props.bantuan}
          galat={fieldState.error?.message}
          nilai={field.value}
          ubah={field.onChange}
          onBlur={field.onBlur}
          ref={field.ref}
          name={field.name}
          kelasBingkai="h-11"
        />
      )}
    />
  );
}

function bantuanHargaJual(hargaAcuan: number | null): string {
  if (hargaAcuan === null) return "Belum ada harga acuan";
  return `Acuan ${formatRupiah(hargaAcuan)}`;
}

function bantuanBeli(info: InfoBaris): string | undefined {
  // Satuan pcs: harga per pcs sama dengan yang diketik, jadi tidak perlu diulang.
  if (info.hargaBeliPcs === null || info.isi === 1) return undefined;
  return `${formatRupiah(info.hargaBeliPcs)} per pcs`;
}

/** Satuan, jumlah, dan harga. Di laptop empat kolom sebaris. */
function KolomAngka({ indeks, produk, info }: { indeks: number; produk: ProdukBaris | undefined; info: InfoBaris }) {
  const { register, formState } = useFormContext<NilaiForm>();
  const galat = formState.errors.baris?.[indeks];
  const pcs = info.jumlahPcs === null || info.isi === 1 ? undefined : `= ${angka(info.jumlahPcs)} pcs`;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KolomSatuan indeks={indeks} produk={produk} />
      <Input
        label="Jumlah"
        inputMode="numeric"
        placeholder="0"
        className="h-11 tabular-nums"
        bantuan={pcs}
        galat={galat?.jumlah?.message}
        {...register(`baris.${indeks}.jumlah`, { setValueAs: keAngka })}
      />
      <KolomHarga indeks={indeks} nama="hargaBeliSatuan" label="Harga beli per satuan" bantuan={bantuanBeli(info)} />
      <KolomHarga indeks={indeks} nama="hargaJual" label="Harga jual per pcs" bantuan={bantuanHargaJual(info.hargaAcuan)} />
    </div>
  );
}

function KolomProduk(props: { id: string; label: string | null; pilih: (id: number) => void; galat?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-style-label-kolom text-fg-label">
        Produk
      </label>
      <PilihProduk id={props.id} labelTerpilih={props.label} pilih={props.pilih} galat={props.galat} />
      {props.galat ? <p className="text-style-body-s text-fg-danger">{props.galat}</p> : null}
    </div>
  );
}

function Subtotal({ info }: { info: InfoBaris }) {
  if (info.subtotalBeli === null || info.jumlahPcs === null) return null;
  return (
    // ml-auto: saat keterangan harga memenuhi baris di ponsel, subtotal turun ke baris baru tetapi tetap rata kanan.
    <span className="ml-auto flex shrink-0 flex-col items-end text-right">
      <span className="text-style-caption text-fg-muted">{angka(info.jumlahPcs)} pcs · subtotal beli</span>
      <span className="text-style-body-m-strong tabular-nums">{formatRupiah(info.subtotalBeli)}</span>
    </span>
  );
}

function KeteranganHarga({ info }: { info: InfoBaris }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {info.perluPersetujuan ? <Badge variant="peringatan">Perlu persetujuan owner</Badge> : null}
        {info.ubahAcuan ? <Badge variant="secondary">Harga acuan ikut diperbarui</Badge> : null}
      </div>
      {info.perluPersetujuan && info.hargaBatch !== null ? (
        <p className="text-style-body-s text-fg-muted">
          Sampai disetujui, batch ini dijual {formatRupiah(info.hargaBatch)} per pcs.
        </p>
      ) : null}
      {info.peringatan.map((p) => (
        <p key={p} className="text-style-body-s text-warning-fg">
          {p}
        </p>
      ))}
    </div>
  );
}

/** Ringkasan baris: keterangan harga di kiri, jumlah pcs dan subtotal beli di kanan. */
function KakiKartu({ info }: { info: InfoBaris }) {
  const adaKeterangan = info.perluPersetujuan || info.ubahAcuan || info.peringatan.length > 0;
  if (!adaKeterangan && info.subtotalBeli === null) return null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border-default pt-3">
      {adaKeterangan ? <KeteranganHarga info={info} /> : <span />}
      <Subtotal info={info} />
    </div>
  );
}
