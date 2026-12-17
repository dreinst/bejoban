import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatRupiah } from "@/lib/rupiah";
import type { ProdukDto } from "../tipe";
import { SelStok } from "./sel-stok";

export type CabangKolom = { id: number; nama: string };

function hargaTampil(harga: string | null): string {
  if (harga === null) return "–";
  return formatRupiah(harga);
}

/** Kode, kategori, merek, ukuran dalam satu baris supaya baris tabel cukup dua baris. */
function KeteranganProduk({ produk }: { produk: ProdukDto }) {
  const bagian = [produk.kode, produk.kategori.nama, produk.merek, produk.ukuran].filter(Boolean);
  return <span className="text-style-caption text-fg-muted">{bagian.join(" · ")}</span>;
}

function LencanaStatus({ produk }: { produk: ProdukDto }) {
  if (produk.aktif) return null;
  return <Badge variant="destructive">Nonaktif</Badge>;
}

function stokJasa(produk: ProdukDto): boolean {
  return produk.kategori.tipe === "jasa";
}

/** Tabel untuk layar lebar. */
export function TabelProduk({ data, cabang }: { data: ProdukDto[]; cabang: CabangKolom[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Produk</TableHead>
            <TableHead angka>Harga acuan</TableHead>
            {cabang.map((c) => (
              <TableHead key={c.id}>{c.nama}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <Link href={`/produk/${p.id}`} className="flex flex-col gap-0.5 hover:underline">
                  <span className="flex items-center gap-2 text-style-body-m-strong">
                    {p.nama} <LencanaStatus produk={p} />
                  </span>
                  <KeteranganProduk produk={p} />
                </Link>
              </TableCell>
              <TableCell angka>{hargaTampil(p.hargaAcuan)}</TableCell>
              {cabang.map((c) => (
                <TableCell key={c.id}>
                  {stokJasa(p) ? (
                    <span className="text-style-caption text-fg-muted">Jasa</span>
                  ) : (
                    <SelStok stok={p.stok.find((s) => s.cabangId === c.id)} />
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Kartu untuk ponsel. */
export function KartuProduk({ data, cabang }: { data: ProdukDto[]; cabang: CabangKolom[] }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {data.map((p) => (
        <li key={p.id}>
          <Link
            href={`/produk/${p.id}`}
            className="flex min-h-11 flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 hover:bg-hover"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-style-body-m-strong">
                  {p.nama} <LencanaStatus produk={p} />
                </span>
                <KeteranganProduk produk={p} />
              </div>
              <span className="shrink-0 text-style-body-m-strong">{hargaTampil(p.hargaAcuan)}</span>
            </div>
            {stokJasa(p) ? null : (
              <div className="grid grid-cols-2 gap-3 border-t border-border-default pt-3">
                {cabang.map((c) => (
                  <div key={c.id} className="flex flex-col gap-1">
                    <span className="text-style-caption text-fg-muted">{c.nama}</span>
                    <SelStok stok={p.stok.find((s) => s.cabangId === c.id)} />
                  </div>
                ))}
              </div>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
