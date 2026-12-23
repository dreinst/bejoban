"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { Controller, useForm, useWatch, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { InputRupiah } from "@/components/ui/input-rupiah";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { Peran } from "@/features/auth/peran";
import { useProdukBaris } from "@/features/barang-masuk/hooks";
import { PilihProduk } from "@/features/barang-masuk/komponen/pilih-produk";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { opsiJoi } from "@/lib/api";
import { formatRupiah } from "@/lib/rupiah";
import { hitungMarginPersen } from "../hitung";
import { useAjukanHarga, useBatchHarga } from "../hooks";
import { PANJANG_ALASAN_MAKS, skemaAjukanHarga } from "../skema";
import type { BatchHargaDto, InputAjukanHarga } from "../tipe";
import { ChipSelisih } from "./chip-selisih";
import { cariBatch, PilihBatch } from "./pilih-batch";

const KOLOM_FORM = ["batchId", "hargaBaru", "alasan"] as const;

/** Kolom angka: kosong menjadi undefined supaya Joi memberi pesan "wajib diisi", bukan "harus angka". */
function keAngka(nilai: unknown): number | undefined {
  if (nilai === "" || nilai === null || nilai === undefined) return undefined;
  return Number(nilai);
}

/** Selisih terhadap harga batch sekarang; margin hanya dihitung untuk owner (aturan bisnis 4). */
function PratinjauHarga({ batch, hargaBaru, sudahOwner }: { batch?: BatchHargaDto; hargaBaru?: number; sudahOwner: boolean }) {
  if (!batch || hargaBaru === undefined || !Number.isInteger(hargaBaru) || hargaBaru <= 0) return null;
  const marginLama = hitungMarginPersen(Number(batch.hargaJual), Number(batch.hargaBeli));
  const marginBaru = hitungMarginPersen(hargaBaru, Number(batch.hargaBeli));
  return (
    <div aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-surface-subtle px-3 py-2">
      <span className="text-style-body-m text-fg-muted line-through decoration-1">{formatRupiah(batch.hargaJual)}</span>
      <ArrowRightIcon aria-label="menjadi" className="size-4 text-fg-muted" />
      <span className="text-style-body-m-strong">{formatRupiah(hargaBaru)}</span>
      <ChipSelisih hargaLama={batch.hargaJual} hargaBaru={String(hargaBaru)} denganRupiah />
      {sudahOwner && marginBaru !== null ? (
        <span className="text-style-body-s text-fg-muted">
          Margin {marginLama === null ? "-" : `${marginLama.toLocaleString("id-ID")}%`} →{" "}
          <span className="font-bold text-fg">{marginBaru.toLocaleString("id-ID")}%</span>
        </span>
      ) : null}
    </div>
  );
}

function Bagian({ judul, keterangan, children }: { judul: string; keterangan: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-style-h3">{judul}</h2>
        <p className="text-style-body-s text-fg-muted">{keterangan}</p>
      </div>
      {children}
    </section>
  );
}

type PropsKolomHarga = {
  control: Control<InputAjukanHarga>;
  register: UseFormRegister<InputAjukanHarga>;
  galat: FieldErrors<InputAjukanHarga>;
  batch?: BatchHargaDto;
  hargaBaru?: number;
  sudahOwner: boolean;
  sedangMengirim: boolean;
  galatUmum: string | null;
};

/** Kolom kanan di laptop (menempel saat daftar batch digulir); di HP ada di bawah daftar batch. */
function KolomHargaBaru(props: PropsKolomHarga) {
  const { galat } = props;
  return (
    <div className="flex flex-col gap-4 lg:sticky lg:top-6">
      <Bagian judul="Harga baru" keterangan="Harga per pcs. Alasan dibaca owner saat memutuskan.">
        <div className="flex flex-col gap-2">
          <Controller
            control={props.control}
            name="hargaBaru"
            render={({ field }) => (
              <InputRupiah
                label="Harga jual baru per pcs"
                nilai={field.value}
                ubah={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                name={field.name}
                galat={galat.hargaBaru?.message}
                kelasBingkai="h-11"
                className="text-style-h3"
              />
            )}
          />
          <PratinjauHarga batch={props.batch} hargaBaru={props.hargaBaru} sudahOwner={props.sudahOwner} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="alasan" className="text-style-label-kolom text-fg-label">
            Alasan
          </label>
          <Textarea
            id="alasan"
            maxLength={PANJANG_ALASAN_MAKS}
            placeholder="Contoh: harga distributor naik, cuci gudang"
            aria-invalid={galat.alasan ? true : undefined}
            className="min-h-24 rounded-md border-border-input bg-surface text-style-body-m"
            {...props.register("alasan")}
          />
          {galat.alasan ? <p className="text-style-body-s text-fg-danger">{galat.alasan.message}</p> : null}
        </div>
      </Bagian>
      {props.galatUmum ? (
        <Alert variant="destructive">
          <AlertDescription>{props.galatUmum}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href="/harga" className={buttonVariants({ variant: "outline", className: "h-11" })}>
          Batal
        </Link>
        <Button type="submit" className="h-11" disabled={props.sedangMengirim}>
          {props.sudahOwner ? "Simpan, langsung berlaku" : "Kirim pengajuan"}
        </Button>
      </div>
    </div>
  );
}

function labelProduk(produk: { kode: string; nama: string } | undefined): string | null {
  if (!produk) return null;
  return `${produk.kode} · ${produk.nama}`;
}

type Props = { peran: Peran; produkAwal: number | null };

/**
 * Next.js menyimpan halaman yang ditinggalkan (cacheComponents), jadi isian lama muncul lagi saat form dibuka
 * kembali. Setelah tersimpan, key baru membuat form dari nol; reset() menyisakan kolom angka yang salah terbaca.
 */
export function FormAjukanHarga(props: Props) {
  const [urutan, setUrutan] = useState(0);
  return <IsiFormAjukanHarga key={urutan} {...props} saatTersimpan={() => setUrutan((n) => n + 1)} />;
}

/**
 * Admin mengajukan harga baru untuk batch cabangnya dan menunggu owner. Owner memakai form yang sama, tetapi
 * harganya langsung berlaku (PRD 04 Bagian A aturan 1).
 */
function IsiFormAjukanHarga({ peran, produkAwal, saatTersimpan }: Props & { saatTersimpan: () => void }) {
  const router = useRouter();
  const sudahOwner = peran === "owner";
  const [produkId, setProdukId] = useState<number | null>(produkAwal);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const produk = useProdukBaris(produkId);
  const batch = useBatchHarga(produkId);
  const ajukan = useAjukanHarga();
  const { register, handleSubmit, setError, resetField, control, formState } = useForm<InputAjukanHarga>({
    resolver: joiResolver(skemaAjukanHarga, opsiJoi),
    defaultValues: { alasan: "" },
  });
  // setValueAs hanya berlaku untuk input teks, jadi nilai radio batch tetap string ("12"); dinormalkan di sini.
  const batchId = keAngka(useWatch({ control, name: "batchId" }));
  const hargaBaru = useWatch({ control, name: "hargaBaru" });

  const gantiProduk = (id: number) => {
    setProdukId(id);
    resetField("batchId");
  };

  const kirimNilai = async (nilai: InputAjukanHarga) => {
    setGalatUmum(null);
    try {
      const hasil = await ajukan.mutateAsync(nilai);
      toast.add(
        sudahOwner
          ? { title: "Harga baru berlaku", description: "Harga jual batch sudah diubah.", type: "success" }
          : { title: "Pengajuan terkirim", description: "Owner akan menerima pemberitahuan.", type: "success" },
      );
      saatTersimpan();
      router.push(`/harga/${hasil.id}`);
    } catch (galat) {
      setGalatUmum(terapkanGalatServer(galat, KOLOM_FORM, (k, pesan) => setError(k, { message: pesan })));
    }
  };

  // isSubmitting baru berubah setelah render ulang; klik kedua yang sangat cepat masih lolos tanpa penanda ini.
  const sedangMengirim = useRef(false);
  const kirim = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sedangMengirim.current) return;
    sedangMengirim.current = true;
    try {
      await handleSubmit(kirimNilai)(e);
    } finally {
      sedangMengirim.current = false;
    }
  };

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-2">
        <Link
          href="/harga"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 h-11 self-start text-fg-muted md:h-9" })}
        >
          <ArrowLeftIcon aria-hidden />
          {sudahOwner ? "Persetujuan harga" : "Pengajuan harga"}
        </Link>
        <KepalaHalaman
          judul={sudahOwner ? "Ubah harga batch" : "Ajukan harga batch"}
          keterangan={
            sudahOwner
              ? "Harga baru langsung berlaku untuk batch yang dipilih saja. Batch lain tidak berubah."
              : "Harga lama tetap dipakai sampai owner menyetujui. Hanya batch yang dipilih yang berubah."
          }
        />
      </div>
      <form
        onSubmit={kirim}
        noValidate
        className="grid max-w-6xl gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start"
      >
        <Bagian judul="Produk dan batch" keterangan="Harga jual mengikuti batch, jadi pilih batch yang ingin diubah.">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pilih-produk" className="text-style-body-m-strong">
              Produk
            </label>
            <PilihProduk id="pilih-produk" labelTerpilih={labelProduk(produk.data)} pilih={gantiProduk} />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-style-body-m-strong">Batch</span>
            <PilihBatch
              produkId={produkId}
              batchTerpilih={batchId}
              daftarkan={register("batchId", { setValueAs: keAngka })}
              galat={formState.errors.batchId?.message}
            />
          </div>
        </Bagian>
        <KolomHargaBaru
          control={control}
          register={register}
          galat={formState.errors}
          batch={cariBatch(batch.data, batchId)}
          hargaBaru={hargaBaru}
          sudahOwner={sudahOwner}
          sedangMengirim={formState.isSubmitting}
          galatUmum={galatUmum}
        />
      </form>
    </main>
  );
}
