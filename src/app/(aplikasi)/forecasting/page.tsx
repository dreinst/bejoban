import Link from "next/link";
import { Ikon } from "@/components/ikon";
import { Dijaga } from "@/features/auth/dijaga";
import { JudulForecasting, LayarForecasting, TombolPerbarui } from "@/features/forecasting/layar-forecasting";
import { ambilForecasting, PILIHAN_RENTANG, type Rentang, type SaringanForecast } from "@/features/forecasting/query";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const satu = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const idAtauNull = (v: string) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

async function Isi({ searchParams }: Props) {
  const sp = await searchParams;
  const rentang = Number(satu(sp.rentang));
  const saringan: SaringanForecast = {
    produkId: idAtauNull(satu(sp.produk)),
    cabangId: idAtauNull(satu(sp.cabang)),
    rentang: (PILIHAN_RENTANG as readonly number[]).includes(rentang) ? (rentang as Rentang) : 8,
  };
  const data = await ambilForecasting(saringan);
  if (!data.siap) return <BelumSiap />;
  return <LayarForecasting data={data} saringan={saringan} />;
}

// Figma 4c: model belum ada atau data kurang. Tabel prediksi_mingguan dan rekomendasi_restock diisi job dari keluaran AE.
function BelumSiap() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <JudulForecasting aksi={<TombolPerbarui />} />
      <section className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong/30 bg-surface px-4 py-10 text-center">
        <h2 className="text-style-h4">Model prediksi belum siap</h2>
        <p className="max-w-2xl text-style-body-s text-fg-muted">
          Belum ada hasil model dari tim DS dan AE. Model butuh riwayat penjualan mingguan per produk dan cabang yang
          cukup panjang. Impor data historis Kasir Pintar atau tunggu sampai data cukup.
        </p>
        <Link
          href="/laporan"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-style-label-tombol hover:bg-secondary-hover"
        >
          <Ikon nama="unduh" />
          Impor data historis
        </Link>
      </section>
      <div className="flex gap-3 rounded-lg border border-border-default bg-surface p-4">
        <Ikon nama="info" className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="text-style-body-m-strong">Peringatan stok menipis tetap berjalan</p>
          <p className="text-style-body-s text-fg-muted">
            Selama model belum siap, owner tetap menerima peringatan dari batas stok minimum di halaman Stok lintas cabang.
          </p>
        </div>
      </div>
    </main>
  );
}

// Figma 4d: memuat.
function KerangkaForecasting() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8" aria-busy="true">
      <JudulForecasting />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-28 flex-col gap-2 rounded-lg border border-border-default bg-surface p-5">
            <div className="h-6 w-24 animate-pulse rounded bg-skeleton" />
            <div className="h-3 w-32 animate-pulse rounded bg-skeleton" />
            <div className="h-3 w-40 animate-pulse rounded bg-skeleton" />
          </div>
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-lg border border-border-default bg-skeleton/60" />
      <p className="text-style-body-s text-fg-muted">Memuat prediksi terbaru...</p>
    </main>
  );
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/forecasting" kerangka={<KerangkaForecasting />}>
      <Isi {...props} />
    </Dijaga>
  );
}
