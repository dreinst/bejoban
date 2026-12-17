import { Badge } from "@/components/ui/badge";
import type { StokCabangDto } from "../tipe";

/**
 * Label keadaan stok, mengikuti hitungan server (`menipis`: batas minimum di atas 0 dan stok tidak melebihinya).
 * Produk dengan batas minimum 0 tidak dipantau, jadi tanpa label walau stoknya 0; dengan begitu label sama dengan
 * saklar "Hanya stok menipis" dan halaman peringatan.
 */
export function LencanaStok({ stok }: { stok: StokCabangDto }) {
  if (!stok.menipis) return null;
  if (stok.jumlah === 0) return <Badge variant="destructive">Habis</Badge>;
  return <Badge variant="peringatan">Menipis</Badge>;
}

/** Stok satu cabang: "27 pcs" dengan labelnya, lalu pecahan bila ada satuan besar. */
export function SelStok({ stok }: { stok: StokCabangDto | undefined }) {
  if (!stok) return <span className="text-style-body-s text-fg-muted">–</span>;
  const adaPecahan = stok.pecahan !== `${stok.jumlah} pcs`;
  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-style-angka-tabel">{stok.jumlah} pcs</span>
        <LencanaStok stok={stok} />
      </span>
      {adaPecahan ? <span className="text-style-caption text-fg-muted">{stok.pecahan}</span> : null}
    </div>
  );
}
