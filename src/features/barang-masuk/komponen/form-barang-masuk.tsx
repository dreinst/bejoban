"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  FormProvider,
  useFieldArray,
  useForm,
  type FieldPath,
  type ResolverOptions,
  type ResolverResult,
} from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { opsiJoi, validasi } from "@/lib/api";
import { useSimpanBarangMasuk } from "../hooks";
import type { PeranHarga } from "../server/hitung";
import { skemaBarangMasuk } from "../skema";
import type { InputBarangMasuk } from "../tipe";
import { BarisBarangMasuk } from "./baris-barang-masuk";
import { KepalaDokumen, type PilihanCabang } from "./kepala-dokumen";
import { BARIS_KOSONG, type BarisForm, type NilaiForm } from "./info-baris";
import { RingkasanBarangMasuk } from "./ringkasan-barang-masuk";

const BARIS_TERBANYAK = 50;
const KOLOM_KEPALA = ["cabangId", "pemasok", "jenisPemasok", "tanggalPesan", "tanggalTerima", "baris"] as const;
const KOLOM_BARIS = ["produkId", "satuanId", "jumlah", "hargaBeliSatuan", "hargaJual", "alasanHarga"] as const;

type Props = {
  peran: PeranHarga;
  /** Admin: cabang dari sesi (satu pilihan). Owner: semua cabang. */
  cabang: PilihanCabang[];
  produkAwal: number | null;
};

function nilaiAwal(peran: PeranHarga, cabang: PilihanCabang[], produkAwal: number | null): NilaiForm {
  const barisPertama: BarisForm = produkAwal === null ? BARIS_KOSONG : { ...BARIS_KOSONG, produkId: produkAwal };
  return {
    cabangId: peran === "owner" ? undefined : cabang[0]?.id,
    pemasok: "",
    jenisPemasok: "distributor",
    tanggalPesan: null,
    tanggalTerima: undefined,
    baris: [barisPertama],
  };
}

const resolverJoi = joiResolver(skemaBarangMasuk, opsiJoi);

/**
 * Nilai form (angka boleh kosong) berbeda tipe dengan hasil validasi (InputBarangMasuk), dan joiResolver
 * tidak membedakan keduanya. Galat tetap diformat joiResolver; nilai yang lolos diambil dari Joi yang bertipe.
 */
async function resolverBarangMasuk(
  nilai: NilaiForm,
  konteks: unknown,
  opsi: ResolverOptions<NilaiForm>,
): Promise<ResolverResult<NilaiForm, InputBarangMasuk>> {
  const hasil = await resolverJoi(nilai, konteks, opsi);
  if (Object.keys(hasil.errors).length > 0) return { values: {}, errors: hasil.errors };
  return { values: validasi(skemaBarangMasuk, nilai), errors: {} };
}

/** Semua kolom yang bisa menerima pesan galat per field dari server (`baris.0.jumlah`, …). */
function kolomGalat(jumlahBaris: number): FieldPath<NilaiForm>[] {
  const kolom: FieldPath<NilaiForm>[] = [...KOLOM_KEPALA];
  for (let i = 0; i < jumlahBaris; i += 1) {
    for (const nama of KOLOM_BARIS) kolom.push(`baris.${i}.${nama}`);
  }
  return kolom;
}

function namaCabangTerpilih(cabang: PilihanCabang[], cabangId: number | undefined): string {
  return cabang.find((c) => c.id === cabangId)?.nama ?? "";
}

export function FormBarangMasuk({ peran, cabang, produkAwal }: Props) {
  const router = useRouter();
  const simpan = useSimpanBarangMasuk();
  const [ringkasan, setRingkasan] = useState<InputBarangMasuk | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const form = useForm<NilaiForm, unknown, InputBarangMasuk>({
    resolver: resolverBarangMasuk,
    defaultValues: nilaiAwal(peran, cabang, produkAwal),
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "baris" });

  const lanjut = form.handleSubmit((nilai) => {
    setGalatUmum(null);
    setRingkasan(nilai);
  });

  const simpanSekarang = async () => {
    if (!ringkasan) return;
    try {
      const hasil = await simpan.mutateAsync(ringkasan);
      toast.add({ title: "Barang masuk tersimpan", description: hasil.nomor, type: "success" });
      router.push(`/barang-masuk/${hasil.id}`);
    } catch (galat) {
      setRingkasan(null);
      const kolom = kolomGalat(fields.length);
      setGalatUmum(terapkanGalatServer(galat, kolom, (k, pesan) => form.setError(k, { message: pesan })));
    }
  };

  if (ringkasan) {
    return (
      <Kerangka>
        <RingkasanBarangMasuk
          nilai={ringkasan}
          peran={peran}
          namaCabang={namaCabangTerpilih(cabang, ringkasan.cabangId)}
          menyimpan={simpan.isPending}
          kembali={() => setRingkasan(null)}
          simpan={simpanSekarang}
        />
      </Kerangka>
    );
  }

  const galatDaftar = form.formState.errors.baris?.message ?? form.formState.errors.baris?.root?.message;
  return (
    <Kerangka>
      <FormProvider {...form}>
        <form onSubmit={lanjut} noValidate className="flex flex-col gap-4">
          {galatUmum ? (
            <Alert variant="destructive">
              <AlertDescription>{galatUmum}</AlertDescription>
            </Alert>
          ) : null}
          <KepalaDokumen peran={peran} cabang={cabang} />
          <ul className="flex flex-col gap-3" aria-label="Daftar barang">
            {fields.map((field, indeks) => (
              <BarisBarangMasuk
                key={field.id}
                indeks={indeks}
                peran={peran}
                hapus={fields.length > 1 ? () => remove(indeks) : null}
              />
            ))}
          </ul>
          {galatDaftar ? <p className="text-style-body-s text-fg-danger">{galatDaftar}</p> : null}
          <Button
            type="button"
            variant="outline"
            className="h-11 self-start"
            disabled={fields.length >= BARIS_TERBANYAK}
            onClick={() => append(BARIS_KOSONG)}
          >
            <PlusIcon /> Tambah barang
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link href="/barang-masuk" className={buttonVariants({ variant: "outline", className: "h-11" })}>
              Batal
            </Link>
            <Button type="submit" className="h-11">
              Periksa ringkasan
            </Button>
          </div>
        </form>
      </FormProvider>
    </Kerangka>
  );
}

function Kerangka({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Catat barang masuk"
        keterangan="Stok bertambah saat disimpan. Harga jual baru dari admin menunggu persetujuan owner."
      />
      {children}
    </main>
  );
}
