import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/rupiah";
import type { DetailProdukDto } from "../tipe";

const KETERANGAN_KHUSUS_OWNER = "Hanya owner yang dapat mengubah data produk dan satuannya.";

/** Tampilan baca saja untuk admin: tab Data. */
export function InfoDataProduk({ produk }: { produk: DetailProdukDto }) {
  const data: [string, string][] = [
    ["Kode produk", produk.kode],
    ["Nama produk", produk.nama],
    ["Kategori", `${produk.kategori.nama} (${produk.kategori.tipe})`],
    ["Merek", produk.merek ?? "–"],
    ["Ukuran", produk.ukuran ?? "–"],
    ["Barcode", produk.barcode ?? "–"],
    ["Harga acuan", produk.hargaAcuan === null ? "–" : formatRupiah(produk.hargaAcuan)],
    ["Status", produk.aktif ? "Aktif" : "Nonaktif"],
  ];
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-2 md:p-6">
        {data.map(([label, isi]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-style-caption text-fg-muted">{label}</dt>
            <dd className="text-style-body-m">{isi}</dd>
          </div>
        ))}
      </dl>
      <p className="text-style-body-s text-fg-muted">{KETERANGAN_KHUSUS_OWNER}</p>
    </div>
  );
}

/** Tampilan baca saja untuk admin: tab Satuan. */
export function InfoSatuanProduk({ produk }: { produk: DetailProdukDto }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-style-body-s text-fg-muted">
        Stok selalu dihitung dalam pcs. Lusin dan karton hanya untuk input barang masuk dan tampilan.
      </p>
      <ul className="flex flex-col gap-2">
        {produk.satuan.map((s) => (
          <li
            key={s.id}
            className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border-default p-3"
          >
            <span className="text-style-body-m-strong">{s.nama}</span>
            <span className="flex items-center gap-2 text-style-body-m">
              isi {s.isi} pcs
              {s.aktif ? null : <Badge variant="destructive">Nonaktif</Badge>}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-style-body-s text-fg-muted">{KETERANGAN_KHUSUS_OWNER}</p>
    </div>
  );
}
