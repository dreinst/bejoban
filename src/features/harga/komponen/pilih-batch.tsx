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

function KartuBatch({ b, terpilih, daftarkan }: { b: BatchHargaDto; terpilih: boolean; daftarkan: Props["daftarkan"] }) {
  // Batch yang masih menunggu keputusan tidak bisa diajukan lagi (server menjawab 409), jadi dinonaktifkan di sini.
  const sudahMenunggu = b.statusHarga === "menunggu";
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border border-border-default bg-surface p-3 has-focus-visible:ring-[3px] has-focus-visible:ring-focus-ring",
        terpilih && "border-accent bg-selected",
        sudahMenunggu && "cursor-not-allowed opacity-60",
      )}
    >
      <input type="radio" value={b.id} disabled={sudahMenunggu} className="mt-1 size-4 accent-accent" {...daftarkan} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-style-body-m-strong">
          Masuk {tanggal(b.tanggalMasuk)}
          <Badge variant="gelap">{b.cabang.nama}</Badge>
          {sudahMenunggu ? <Badge variant="peringatan">Menunggu owner</Badge> : null}
        </span>
        <span className="text-style-body-s text-fg-muted">
          Sisa {b.sisa} pcs · harga jual {formatRupiah(b.hargaJual)} · harga beli {formatRupiah(b.hargaBeli)}
        </span>
        {sudahMenunggu && b.hargaDiajukan ? (
          <span className="text-style-caption text-fg-muted">Diajukan {formatRupiah(b.hargaDiajukan)}</span>
        ) : null}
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
