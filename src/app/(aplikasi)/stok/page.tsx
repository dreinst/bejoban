import { Dijaga } from "@/features/auth/dijaga";
import { LayarStok } from "@/features/stok/layar-stok";
import { ambilDaftarStok, type SaringanStok } from "@/features/stok/query";
import { isStatusStok } from "@/features/stok/status";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const satu = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Isi({ searchParams }: Props) {
  const sp = await searchParams;
  const kategori = Number(satu(sp.kategori));
  const hal = Number(satu(sp.hal));
  const status = satu(sp.status);
  const saringan: SaringanStok = {
    q: satu(sp.q).slice(0, 80),
    kategoriId: Number.isInteger(kategori) && kategori > 0 ? kategori : null,
    status: isStatusStok(status) ? status : null,
    hal: Number.isInteger(hal) && hal > 0 ? hal : 1,
  };
  const data = await ambilDaftarStok(saringan);
  return <LayarStok data={data} saringan={saringan} />;
}

function KerangkaStok() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8" aria-busy="true">
      <div className="flex flex-col gap-2">
        <h1 className="text-style-h1 md:text-style-display">Stok lintas cabang</h1>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
      </div>
      <div className="h-11 w-full max-w-sm animate-pulse rounded-lg bg-skeleton" />
      <div className="flex flex-col overflow-hidden rounded-lg border border-border-default bg-surface">
        <div className="h-11 bg-surface-subtle" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border-default px-4 py-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="h-3.5 w-48 animate-pulse rounded bg-skeleton" />
              <div className="h-2.5 w-28 animate-pulse rounded bg-skeleton" />
            </div>
            <div className="hidden h-3.5 w-20 animate-pulse rounded bg-skeleton md:block" />
            <div className="h-3.5 w-12 animate-pulse rounded bg-skeleton" />
            <div className="h-6 w-16 animate-pulse rounded bg-skeleton" />
          </div>
        ))}
      </div>
      <p className="text-style-body-s text-fg-muted">Memuat stok dua cabang...</p>
    </main>
  );
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/stok" kerangka={<KerangkaStok />}>
      <Isi {...props} />
    </Dijaga>
  );
}
