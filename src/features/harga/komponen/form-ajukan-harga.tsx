"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { Peran } from "@/features/auth/peran";
import { useProdukBaris } from "@/features/barang-masuk/hooks";
import { PilihProduk } from "@/features/barang-masuk/komponen/pilih-produk";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { opsiJoi } from "@/lib/api";
import { formatRupiah } from "@/lib/rupiah";
import { hitungMarginPersen, hitungSelisih } from "../hitung";
import { useAjukanHarga, useBatchHarga } from "../hooks";
import { PANJANG_ALASAN_MAKS, skemaAjukanHarga } from "../skema";
import type { BatchHargaDto, InputAjukanHarga } from "../tipe";
import { teksSelisih } from "./label";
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
  const { selisih, selisihPersen } = hitungSelisih(Number(batch.hargaJual), hargaBaru);
  const margin = hitungMarginPersen(hargaBaru, Number(batch.hargaBeli));
  return (
    <p className="text-style-body-s text-fg-muted">
      {formatRupiah(batch.hargaJual)} → <span className="font-bold text-fg">{formatRupiah(hargaBaru)}</span> ·{" "}
      {teksSelisih(selisih, selisihPersen)}
      {sudahOwner && margin !== null ? ` · margin ${margin.toLocaleString("id-ID")}%` : null}
    </p>
  );
}

function labelProduk(produk: { kode: string; nama: string } | undefined): string | null {
  if (!produk) return null;
  return `${produk.kode} · ${produk.nama}`;
}

/**
 * Admin mengajukan harga baru untuk batch cabangnya dan menunggu owner. Owner memakai form yang sama, tetapi
 * harganya langsung berlaku (PRD 04 Bagian A aturan 1).
 */
export function FormAjukanHarga({ peran, produkAwal }: { peran: Peran; produkAwal: number | null }) {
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
  const batchId = useWatch({ control, name: "batchId" });
  const hargaBaru = useWatch({ control, name: "hargaBaru" });

  const gantiProduk = (id: number) => {
    setProdukId(id);
    resetField("batchId");
  };

  const kirim = handleSubmit(async (nilai) => {
    setGalatUmum(null);
    try {
      const hasil = await ajukan.mutateAsync(nilai);
      toast.add(
        sudahOwner
          ? { title: "Harga baru berlaku", description: "Harga jual batch sudah diubah.", type: "success" }
          : { title: "Pengajuan terkirim", description: "Owner akan menerima pemberitahuan.", type: "success" },
      );
      router.push(`/harga/${hasil.id}`);
    } catch (galat) {
      setGalatUmum(terapkanGalatServer(galat, KOLOM_FORM, (k, pesan) => setError(k, { message: pesan })));
    }
  });

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul={sudahOwner ? "Ubah harga batch" : "Ajukan harga batch"}
        keterangan={
          sudahOwner
            ? "Harga baru langsung berlaku untuk batch yang dipilih saja. Batch lain tidak berubah."
            : "Harga lama tetap dipakai sampai owner menyetujui. Hanya batch yang dipilih yang berubah."
        }
      />
      <form onSubmit={kirim} noValidate className="flex max-w-2xl flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pilih-produk" className="text-style-body-s font-bold">
            Produk
          </label>
          <PilihProduk id="pilih-produk" labelTerpilih={labelProduk(produk.data)} pilih={gantiProduk} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-style-body-s font-bold">Batch</span>
          <PilihBatch
            produkId={produkId}
            batchTerpilih={batchId}
            daftarkan={register("batchId", { setValueAs: keAngka })}
            galat={formState.errors.batchId?.message}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Input
            label="Harga jual baru per pcs (Rp)"
            inputMode="numeric"
            galat={formState.errors.hargaBaru?.message}
            {...register("hargaBaru", { setValueAs: keAngka })}
          />
          <PratinjauHarga batch={cariBatch(batch.data, batchId)} hargaBaru={hargaBaru} sudahOwner={sudahOwner} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="alasan" className="text-style-body-s font-bold">
            Alasan
          </label>
          <Textarea
            id="alasan"
            maxLength={PANJANG_ALASAN_MAKS}
            placeholder="Contoh: harga distributor naik, cuci gudang"
            aria-invalid={formState.errors.alasan ? true : undefined}
            {...register("alasan")}
          />
          {formState.errors.alasan ? (
            <p className="text-style-body-s text-fg-danger">{formState.errors.alasan.message}</p>
          ) : null}
        </div>
        {galatUmum ? (
          <Alert variant="destructive">
            <AlertDescription>{galatUmum}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-11" disabled={formState.isSubmitting}>
            {sudahOwner ? "Simpan, langsung berlaku" : "Kirim pengajuan"}
          </Button>
          <Link href="/harga" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Batal
          </Link>
        </div>
      </form>
    </main>
  );
}
