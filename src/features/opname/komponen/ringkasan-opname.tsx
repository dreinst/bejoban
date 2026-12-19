import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import { warnaSelisih } from "../label";
import type { BatchBerubahDto, RingkasanAlasanDto, RingkasanOpnameDto } from "../tipe";
import { BadgeAlasan, TeksSelisih } from "./badge-opname";

function Statistik({ label, nilai, className }: { label: string; nilai: string; className?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-style-caption text-fg-muted">{label}</dt>
      <dd className={cn("text-style-h3 whitespace-nowrap tabular-nums", className)}>{nilai}</dd>
    </div>
  );
}

function BarisAlasan({ a }: { a: RingkasanAlasanDto }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_5rem_9rem]">
      <span className="flex flex-wrap items-center gap-2">
        {a.alasan ? <BadgeAlasan alasan={a.alasan} /> : <Badge variant="outline">Belum ada alasan</Badge>}
        <span className="text-style-body-s text-fg-muted">{angka(a.jumlahBaris)} produk</span>
      </span>
      <span className="text-right">
        <TeksSelisih selisih={a.unit} /> pcs
      </span>
      <span className={cn("col-span-2 text-right text-style-body-m tabular-nums sm:col-span-1", warnaSelisih(Number(a.estimasiNilai)))}>
        {formatRupiah(a.estimasiNilai)}
      </span>
    </li>
  );
}

/** Ringkasan untuk owner sebelum memutuskan: jumlah, unit per alasan, dan estimasi nilai selisih. */
export function RingkasanOpname({ r }: { r: RingkasanOpnameDto }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6">
      <h2 className="text-style-h4">Ringkasan selisih</h2>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Statistik label="Produk dihitung" nilai={angka(r.jumlahProduk)} />
        <Statistik label="Produk berselisih" nilai={angka(r.jumlahBerselisih)} />
        <Statistik
          label="Estimasi nilai selisih"
          nilai={formatRupiah(r.estimasiNilai)}
          className={cn("col-span-2 sm:col-span-1", warnaSelisih(Number(r.estimasiNilai)))}
        />
      </dl>
      {r.perAlasan.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border-default border-t border-border-default">
          {r.perAlasan.map((a) => (
            <BarisAlasan key={a.alasan ?? "tanpa"} a={a} />
          ))}
        </ul>
      ) : null}
      <p className="text-style-caption text-fg-muted">
        Estimasi = selisih × harga beli batch tertua yang masih bersisa, atau batch terbaru bila stok habis.
      </p>
    </section>
  );
}

function asalBatch(b: BatchBerubahDto): string {
  if (b.batchPenyesuaian) return "Batch penyesuaian opname";
  return `Masuk ${formatWaktuWIB(b.tanggalMasuk)}`;
}

function kunciBatch(b: BatchBerubahDto): string {
  return `${b.batchId}-${b.perubahan}`;
}

/** Batch yang bertambah atau berkurang saat finalisasi (dari buku stok bernomor opname ini). */
export function DaftarBatchBerubah({ batch }: { batch: BatchBerubahDto[] }): React.JSX.Element | null {
  if (batch.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="judul-batch">
      <h2 id="judul-batch" className="text-style-h4">
        Batch yang berubah ({batch.length})
      </h2>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produk</TableHead>
              <TableHead>Batch</TableHead>
              <TableHead>Asal</TableHead>
              <TableHead angka>Perubahan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batch.map((b) => (
              <TableRow key={kunciBatch(b)}>
                <TableCell className="text-style-body-m-strong">{b.nama}</TableCell>
                <TableCell className="tabular-nums">#{b.batchId}</TableCell>
                <TableCell>{asalBatch(b)}</TableCell>
                <TableCell angka>
                  <TeksSelisih selisih={b.perubahan} /> pcs
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden">
        {batch.map((b) => (
          <li key={kunciBatch(b)} className="flex items-start justify-between gap-3 rounded-lg border border-border-default bg-surface p-4">
            <span className="flex min-w-0 flex-col">
              <span className="text-style-body-m-strong">{b.nama}</span>
              <span className="text-style-body-s text-fg-muted">
                Batch #{b.batchId} · {asalBatch(b)}
              </span>
            </span>
            <span className="shrink-0 text-style-body-m">
              <TeksSelisih selisih={b.perubahan} /> pcs
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
