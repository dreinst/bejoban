import { Badge } from "@/components/ui/badge";
import type { StokCabangDto } from "../tipe";

/**
 * Label keadaan stok. Habis tampil untuk stok 0 walau batas minimumnya 0 (tanpa peringatan), karena
 * kasir tetap perlu tahu barangnya kosong. Menipis mengikuti hitungan server.
 */
export function LencanaStok({ stok }: { stok: StokCabangDto }) {
  if (stok.jumlah === 0) return <Badge variant="destructive">Habis</Badge>;
  if (stok.menipis) return <Badge variant="peringatan">Menipis</Badge>;
  return null;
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
