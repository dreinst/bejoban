import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB } from "@/lib/waktu";
import { cn } from "@/lib/utils";
import { LABEL_ALASAN, teksSelisih, warnaSelisih } from "../label";
import type { BatchBerubahDto, RingkasanOpnameDto } from "../tipe";

function Angka({ label, nilai }: { label: string; nilai: string | number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-style-body-s text-fg-muted">{label}</dt>
      <dd className="text-style-h2">{nilai}</dd>
    </div>
  );
}

/** Ringkasan untuk owner sebelum memutuskan: jumlah, unit per alasan, dan estimasi nilai selisih. */
export function RingkasanOpname({ r }: { r: RingkasanOpnameDto }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4">
      <h2 className="text-style-h3">Ringkasan selisih</h2>
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Angka label="Produk dihitung" nilai={r.jumlahProduk} />
        <Angka label="Baris berselisih" nilai={r.jumlahBerselisih} />
        <Angka label="Estimasi nilai selisih" nilai={formatRupiah(r.estimasiNilai)} />
      </dl>
      {r.perAlasan.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border-default">
          {r.perAlasan.map((a) => (
            <li key={a.alasan ?? "tanpa"} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span className="text-style-body-m">
                {a.alasan ? LABEL_ALASAN[a.alasan] : "Belum ada alasan"}
                <span className="text-fg-muted"> · {a.jumlahBaris} produk</span>
              </span>
              <span className="text-style-body-m">
                <span className={cn("font-bold", warnaSelisih(a.unit))}>{teksSelisih(a.unit)} pcs</span>
                <span className="text-fg-muted"> · {formatRupiah(a.estimasiNilai)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-style-caption text-fg-muted">
        Estimasi = selisih × harga beli batch tertua yang masih bersisa, atau batch terbaru bila stok habis.
      </p>
    </section>
  );
}

/** Batch yang bertambah atau berkurang saat finalisasi (dari buku stok bernomor opname ini). */
export function DaftarBatchBerubah({ batch }: { batch: BatchBerubahDto[] }) {
  if (batch.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <h2 className="text-style-h3">Batch yang berubah</h2>
      <ul className="flex flex-col divide-y divide-border-default">
        {batch.map((b) => (
          <li key={`${b.batchId}-${b.perubahan}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
            <span className="flex min-w-0 flex-col">
              <span className="text-style-body-m">{b.nama}</span>
              <span className="text-style-caption text-fg-muted">
                Batch #{b.batchId} · {b.batchPenyesuaian ? "batch penyesuaian opname" : `masuk ${formatWaktuWIB(b.tanggalMasuk)}`}
              </span>
            </span>
            <span className={cn("text-style-body-m font-bold", warnaSelisih(b.perubahan))}>{teksSelisih(b.perubahan)} pcs</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
