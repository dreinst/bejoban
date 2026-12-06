import { Badge } from "@/components/ui/badge";
import type { StokCabangDto } from "../tipe";

/** Stok satu cabang: "27 pcs", pecahan bila ada satuan besar, dan badge Menipis. */
export function SelStok({ stok }: { stok: StokCabangDto | undefined }) {
  if (!stok) return <span className="text-style-body-s text-fg-muted">–</span>;
  const adaPecahan = stok.pecahan !== `${stok.jumlah} pcs`;
  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className="text-style-angka-tabel">{stok.jumlah} pcs</span>
      {adaPecahan ? <span className="text-style-caption text-fg-muted">{stok.pecahan}</span> : null}
      {stok.menipis ? <Badge variant="peringatan">Menipis</Badge> : null}
    </div>
  );
}
