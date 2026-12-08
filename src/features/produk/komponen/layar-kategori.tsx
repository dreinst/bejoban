"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarKategori, useSegarkanMasterRealtime, useUbahKategori } from "../hooks";
import type { KategoriDto } from "../tipe";
import { DialogKategori } from "./dialog-kategori";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "./keadaan";

type Dialog = { buka: boolean; kategori: KategoriDto | null };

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

function TabelKategori({ data, ubah }: { data: KategoriDto[]; ubah: (k: KategoriDto) => void }) {
  return (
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
              <Badge variant={k.tipe === "barang" ? "secondary" : "outline"}>{k.tipe}</Badge>
            </TableCell>
            <TableCell angka>{k.jumlahProduk}</TableCell>
            <TableCell>
              <SaklarAktif kategori={k} />
            </TableCell>
            <TableCell>
              <Button variant="ghost" className="h-11" onClick={() => ubah(k)}>
                Ubah
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function LayarKategori() {
  useSegarkanMasterRealtime();
  const daftar = useDaftarKategori();
  const [dialog, setDialog] = useState<Dialog>({ buka: false, kategori: null });
  const bukaBaru = () => setDialog({ buka: true, kategori: null });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <Link href="/produk" className="w-fit text-style-body-s text-fg-muted hover:text-fg">
        &larr; Produk
      </Link>
      <KepalaHalaman
        judul="Kategori produk"
        keterangan="Kategori nonaktif tidak muncul di form produk baru; produk lamanya tetap tampil."
        aksi={
          <Button className="h-11" onClick={bukaBaru}>
            Tambah kategori
          </Button>
        }
      />
      <IsiKategori daftar={daftar} ubah={(k) => setDialog({ buka: true, kategori: k })} tambah={bukaBaru} />
      <DialogKategori
        buka={dialog.buka}
        kategori={dialog.kategori}
        tutup={() => setDialog({ buka: false, kategori: null })}
      />
    </main>
  );
}

function IsiKategori(props: {
  daftar: ReturnType<typeof useDaftarKategori>;
  ubah: (k: KategoriDto) => void;
  tambah: () => void;
}) {
  const { daftar } = props;
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat kategori..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;
  if (daftar.data.length === 0) {
    return (
      <KeadaanKosong
        judul="Belum ada kategori"
        keterangan="Buat kategori pertama, misalnya Ban atau Jasa servis."
        aksi={
          <Button className="h-11" onClick={props.tambah}>
            Tambah kategori
          </Button>
        }
      />
    );
  }
  return <TabelKategori data={daftar.data} ubah={props.ubah} />;
}
