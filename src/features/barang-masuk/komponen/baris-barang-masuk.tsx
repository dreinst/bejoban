"use client";

import { Trash2Icon } from "lucide-react";
import { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatRupiah } from "@/lib/rupiah";
import { useProdukBaris, type ProdukBaris } from "../hooks";
import type { PeranHarga } from "../server/hitung";
import { infoBaris, type InfoBaris, type NilaiForm } from "./info-baris";
import { PilihProduk } from "./pilih-produk";

type Props = { indeks: number; peran: PeranHarga; hapus: (() => void) | null };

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

export function BarisBarangMasuk({ indeks, peran, hapus }: Props) {
  const { register, setValue, control, formState } = useFormContext<NilaiForm>();
  const baris = useWatch({ control, name: `baris.${indeks}` });
  const produk = useProdukBaris(baris.produkId ?? null);
  useIsiAwalBaris(indeks, produk.data);
  const info = infoBaris(baris, produk.data, peran);
  const galat = formState.errors.baris?.[indeks];
  const idProduk = `baris-${indeks}-produk`;

  const pilihProduk = (produkId: number) => {
    setValue(`baris.${indeks}.produkId`, produkId, { shouldValidate: formState.isSubmitted });
    setValue(`baris.${indeks}.satuanId`, undefined);
    setValue(`baris.${indeks}.hargaJual`, undefined);
  };

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-style-label-kolom text-fg-label">Barang {indeks + 1}</span>
        {hapus ? (
          <Button type="button" variant="ghost" size="icon-sm" onClick={hapus} aria-label={`Hapus barang ${indeks + 1}`}>
            <Trash2Icon />
          </Button>
        ) : null}
      </div>
      <KolomProduk
        id={idProduk}
        label={labelProduk(produk.data)}
        pilih={pilihProduk}
        galat={galat?.produkId?.message ?? galat?.message}
      />
      <KolomAngka indeks={indeks} produk={produk.data} info={info} />
      <KeteranganHarga info={info} />
      {info.perluPersetujuan ? (
        <Input
          label="Alasan harga baru (opsional)"
          placeholder="Misalnya: harga distributor naik"
          galat={galat?.alasanHarga?.message}
          {...register(`baris.${indeks}.alasanHarga`)}
        />
      ) : null}
    </li>
  );
}

function KolomSatuan({ indeks, produk }: { indeks: number; produk: ProdukBaris | undefined }) {
  const { register, formState } = useFormContext<NilaiForm>();
  const galat = formState.errors.baris?.[indeks]?.satuanId?.message;
  const id = `baris-${indeks}-satuan`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-style-label-kolom text-fg-label">
        Satuan
      </label>
      <NativeSelect
        id={id}
        className="w-full"
        disabled={!produk}
        aria-invalid={galat ? true : undefined}
        {...register(`baris.${indeks}.satuanId`, { setValueAs: keAngka })}
      >
        <NativeSelectOption value="">Pilih satuan</NativeSelectOption>
        {(produk?.satuan ?? []).map((s) => (
          <NativeSelectOption key={s.satuanId} value={String(s.satuanId)}>
            {s.nama} (isi {s.isi})
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {galat ? <p className="text-style-body-s text-fg-danger">{galat}</p> : null}
    </div>
  );
}

function bantuanHargaJual(hargaAcuan: number | null): string {
  if (hargaAcuan === null) return "Belum ada harga acuan";
  return `Acuan ${formatRupiah(hargaAcuan)}`;
}

/** Satuan, jumlah, dan harga, dengan pratinjau "= N pcs" dan harga beli per pcs di bawah kolomnya. */
function KolomAngka({ indeks, produk, info }: { indeks: number; produk: ProdukBaris | undefined; info: InfoBaris }) {
  const { register, formState } = useFormContext<NilaiForm>();
  const galat = formState.errors.baris?.[indeks];
  const pcs = info.jumlahPcs === null ? undefined : `= ${info.jumlahPcs} pcs`;
  const beliPerPcs = info.hargaBeliPcs === null ? undefined : `${formatRupiah(info.hargaBeliPcs)} per pcs`;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KolomSatuan indeks={indeks} produk={produk} />
      <Input
        label="Jumlah"
        inputMode="numeric"
        bantuan={pcs}
        galat={galat?.jumlah?.message}
        {...register(`baris.${indeks}.jumlah`, { setValueAs: keAngka })}
      />
      <Input
        label="Harga beli per satuan (Rp)"
        inputMode="numeric"
        bantuan={beliPerPcs}
        galat={galat?.hargaBeliSatuan?.message}
        {...register(`baris.${indeks}.hargaBeliSatuan`, { setValueAs: keAngka })}
      />
      <Input
        label="Harga jual per pcs (Rp)"
        inputMode="numeric"
        bantuan={bantuanHargaJual(info.hargaAcuan)}
        galat={galat?.hargaJual?.message}
        {...register(`baris.${indeks}.hargaJual`, { setValueAs: keAngka })}
      />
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

function KeteranganHarga({ info }: { info: InfoBaris }) {
  const adaKeterangan = info.perluPersetujuan || info.ubahAcuan || info.peringatan.length > 0;
  if (!adaKeterangan) return null;
  return (
    <div className="flex flex-col gap-2">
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
