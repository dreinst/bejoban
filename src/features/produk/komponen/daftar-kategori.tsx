"use client";

import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { pesanGalat } from "@/lib/api-klien";
import { useUbahKategori } from "../hooks";
import type { KategoriDto, TipeKategori } from "../tipe";

type Props = { data: KategoriDto[]; ubah: (k: KategoriDto) => void };

const LABEL_TIPE: Record<TipeKategori, string> = { barang: "Barang", jasa: "Jasa" };

export function LencanaTipe({ tipe }: { tipe: TipeKategori }) {
  return <Badge variant={tipe === "barang" ? "secondary" : "outline"}>{LABEL_TIPE[tipe]}</Badge>;
}

function SaklarAktif({ kategori }: { kategori: KategoriDto }) {
  const ubah = useUbahKategori();
  const ganti = async (aktif: boolean) => {
    try {
      await ubah.mutateAsync({ id: kategori.id, aktif });
    } catch (galat) {
      toast.add({ title: "Status gagal diubah", description: pesanGalat(galat), type: "error" });
    }
  };
  return (
    <label className="flex min-h-11 items-center gap-2">
      <Switch checked={kategori.aktif} disabled={ubah.isPending} onCheckedChange={(v) => ganti(v)} />
      <span className="text-style-body-s">{kategori.aktif ? "Aktif" : "Nonaktif"}</span>
    </label>
  );
}

function TombolUbah({ kategori, ubah }: { kategori: KategoriDto; ubah: (k: KategoriDto) => void }) {
  return (
    <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={() => ubah(kategori)}>
      <Pencil aria-hidden />
      Ubah<span className="sr-only"> {kategori.nama}</span>
    </Button>
  );
}

/** Tabel untuk layar lebar. */
export function TabelKategori({ data, ubah }: Props) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nama</TableHead>
            <TableHead>Tipe</TableHead>
            <TableHead angka>Produk</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((k) => (
            <TableRow key={k.id}>
              <TableCell className="text-style-body-m-strong">{k.nama}</TableCell>
              <TableCell>
                <LencanaTipe tipe={k.tipe} />
              </TableCell>
              <TableCell angka>{k.jumlahProduk}</TableCell>
              <TableCell>
                <SaklarAktif kategori={k} />
              </TableCell>
              <TableCell className="text-right">
                <TombolUbah kategori={k} ubah={ubah} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Kartu untuk ponsel: tabel lima kolom tidak muat di 360 px. */
export function KartuKategori({ data, ubah }: Props) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {data.map((k) => (
        <li key={k.id} className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <span className="text-style-body-m-strong">{k.nama}</span>
            <LencanaTipe tipe={k.tipe} />
          </div>
          <span className="text-style-body-s text-fg-muted">{k.jumlahProduk} produk</span>
          <div className="flex items-center justify-between gap-3 border-t border-border-default pt-2">
            <SaklarAktif kategori={k} />
            <TombolUbah kategori={k} ubah={ubah} />
          </div>
        </li>
      ))}
    </ul>
  );
}
