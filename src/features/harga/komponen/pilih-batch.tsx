"use client";

import type { UseFormRegisterReturn } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { KeadaanGalat } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { cn } from "@/lib/utils";
import { tanggal } from "@/lib/format";
import { useBatchHarga } from "../hooks";
import type { BatchHargaDto } from "../tipe";

type Props = {
  produkId: number | null;
  batchTerpilih: number | undefined;
  daftarkan: UseFormRegisterReturn<"batchId">;
  galat?: string;
};

function Angka({ label, nilai, utama = false, className }: { label: string; nilai: string; utama?: boolean; className?: string }) {
  return (
    <span className={cn("flex flex-col gap-0.5", className)}>
      <span className="text-style-caption text-fg-muted">{label}</span>
      <span className={cn("tabular-nums whitespace-nowrap", utama ? "text-style-h3" : "text-style-body-m-strong")}>{nilai}</span>
    </span>
  );
}

function KartuBatch({ b, terpilih, daftarkan }: { b: BatchHargaDto; terpilih: boolean; daftarkan: Props["daftarkan"] }) {
  // Batch yang masih menunggu keputusan tidak bisa diajukan lagi (server menjawab 409), jadi dinonaktifkan di sini.
  const sudahMenunggu = b.statusHarga === "menunggu";
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border border-border-default bg-surface p-3 transition-colors hover:bg-hover has-focus-visible:ring-[3px] has-focus-visible:ring-focus-ring md:p-4",
        terpilih && "border-accent bg-selected hover:bg-selected",
        sudahMenunggu && "cursor-not-allowed opacity-60 hover:bg-surface",
      )}
    >
      <input type="radio" value={b.id} disabled={sudahMenunggu} className="mt-0.5 size-5 shrink-0 accent-accent" {...daftarkan} />
      <span className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="text-style-body-m-strong">
            Masuk {tanggal(b.tanggalMasuk)}
            {/* Di HP sisa ditulis di sini supaya harga jual dan beli muat sebaris. */}
            <span className="font-normal text-fg-muted sm:hidden"> · sisa {b.sisa} pcs</span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{b.cabang.nama}</Badge>
            {sudahMenunggu ? <Badge variant="peringatan">Menunggu owner</Badge> : null}
          </span>
          {sudahMenunggu && b.hargaDiajukan ? (
            <span className="text-style-caption text-fg-muted">Diajukan {formatRupiah(b.hargaDiajukan)}, tunggu keputusan owner</span>
          ) : null}
        </span>
        <span className="flex flex-wrap gap-x-5 gap-y-2 sm:shrink-0 sm:flex-nowrap sm:gap-6 sm:text-right">
          <Angka label="Harga jual" nilai={formatRupiah(b.hargaJual)} utama />
          <Angka label="Harga beli" nilai={formatRupiah(b.hargaBeli)} />
          <Angka label="Sisa" nilai={`${b.sisa} pcs`} className="max-sm:hidden" />
        </span>
      </span>
    </label>
  );
}

/** Daftar batch produk yang masih punya sisa, urut FIFO. Admin hanya melihat batch cabangnya (dibatasi server). */
export function PilihBatch({ produkId, batchTerpilih, daftarkan, galat }: Props) {
  const batch = useBatchHarga(produkId);
  if (produkId === null) return <p className="text-style-body-s text-fg-muted">Pilih produk dulu untuk melihat batchnya.</p>;
  if (batch.isPending) return <p className="text-style-body-s text-fg-muted">Memuat batch...</p>;
  if (batch.isError) return <KeadaanGalat pesan={pesanGalat(batch.error)} ulangi={() => batch.refetch()} />;
  if (batch.data.length === 0) {
    return <p className="text-style-body-s text-fg-muted">Produk ini tidak punya batch dengan sisa stok.</p>;
  }
  return (
    <fieldset className="flex flex-col gap-2" aria-invalid={galat ? true : undefined}>
      <legend className="sr-only">Batch</legend>
      {batch.data.map((b) => (
        <KartuBatch key={b.id} b={b} terpilih={batchTerpilih === b.id} daftarkan={daftarkan} />
      ))}
      {galat ? <p className="text-style-body-s text-fg-danger">{galat}</p> : null}
    </fieldset>
  );
}

export function cariBatch(daftar: BatchHargaDto[] | undefined, id: number | undefined): BatchHargaDto | undefined {
  return daftar?.find((b) => b.id === id);
}
