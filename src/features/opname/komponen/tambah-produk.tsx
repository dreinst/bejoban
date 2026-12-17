"use client";

import { LayersIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { PilihProduk } from "@/features/barang-masuk/komponen/pilih-produk";
import { useDaftarKategori } from "@/features/produk/hooks";
import { pesanGalat } from "@/lib/api-klien";
import { angka } from "@/lib/format";
import { useMuatProduk } from "../hooks";
import type { HasilMuatProduk, InputMuatProduk } from "../tipe";

type PilihanKategori = { value: number | null; label: string };

function teksHasil(hasil: HasilMuatProduk): string {
  if (hasil.ditambah === 0) return "Semua produk itu sudah ada di opname.";
  const lewati = hasil.dilewati > 0 ? `, ${angka(hasil.dilewati)} sudah ada` : "";
  return `${angka(hasil.ditambah)} produk ditambahkan${lewati}.`;
}

function Label({ untuk, children }: { untuk: string; children: string }) {
  return (
    <label htmlFor={untuk} className="text-style-label-kolom text-fg-label">
      {children}
    </label>
  );
}

function PilihKategori(props: { nilai: number | null; ganti: (id: number | null) => void; muat: () => void; sibuk: boolean }) {
  const kategori = useDaftarKategori(true);
  const pilihan: PilihanKategori[] = [
    { value: null, label: "Pilih kategori" },
    ...(kategori.data ?? []).filter((k) => k.tipe === "barang").map((k) => ({ value: k.id, label: k.nama })),
  ];
  return (
    <div className="flex gap-2">
      <Select items={pilihan} value={props.nilai} onValueChange={props.ganti} disabled={kategori.isPending}>
        <SelectTrigger id="tambah-kategori" size="lg" className="w-full min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {pilihan.map((p) => (
            <SelectItem key={String(p.value)} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" className="h-11" disabled={props.nilai === null || props.sibuk} onClick={props.muat}>
        <PlusIcon aria-hidden />
        Muat
      </Button>
    </div>
  );
}

/** "Muat semua" bisa menambah ratusan baris yang hanya bisa dihapus satu per satu, jadi dikonfirmasi dulu. */
function DialogMuatSemua(props: { terbuka: boolean; tutup: () => void; muat: () => void }) {
  return (
    <AlertDialog open={props.terbuka} onOpenChange={(buka) => (buka ? null : props.tutup())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Muat semua produk cabang?</AlertDialogTitle>
          <AlertDialogDescription>
            Semua produk barang yang aktif ditambahkan ke opname dengan stok fisik awal sama dengan stok sistem. Produk
            yang sudah ada dilewati. Baris yang tidak jadi dihitung harus dihapus satu per satu.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={props.muat}>
            <LayersIcon aria-hidden />
            Muat semua
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Tambah baris: satu produk, satu kategori, atau semua produk barang aktif. Stok sistem diisi server. */
export function TambahProduk({ opnameId }: { opnameId: number }): React.JSX.Element {
  const muat = useMuatProduk(opnameId);
  const [kategoriId, setKategoriId] = useState<number | null>(null);
  const [konfirmasiSemua, setKonfirmasiSemua] = useState(false);

  const jalankan = async (input: InputMuatProduk) => {
    try {
      const hasil = await muat.mutateAsync(input);
      toast.add({ title: "Produk dimuat", description: teksHasil(hasil), type: "success" });
    } catch (e) {
      toast.add({ title: "Produk gagal dimuat", description: pesanGalat(e), type: "error" });
    }
  };

  const muatKategori = () => {
    if (kategoriId === null) return;
    jalankan({ kategoriId });
  };

  const muatSemua = () => {
    setKonfirmasiSemua(false);
    jalankan({ semua: true });
  };

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6">
      <h2 className="text-style-h4">Tambah produk</h2>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <div className="flex min-w-0 flex-col gap-1">
          <Label untuk="tambah-satu">Satu produk</Label>
          <PilihProduk id="tambah-satu" labelTerpilih={null} pilih={(produkId) => jalankan({ produkId })} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label untuk="tambah-kategori">Per kategori</Label>
          <PilihKategori
            nilai={kategoriId}
            ganti={setKategoriId}
            sibuk={muat.isPending}
            muat={muatKategori}
          />
        </div>
        <Button variant="outline" className="h-11" disabled={muat.isPending} onClick={() => setKonfirmasiSemua(true)}>
          <LayersIcon aria-hidden />
          Muat semua produk cabang
        </Button>
      </div>
      <DialogMuatSemua terbuka={konfirmasiSemua} tutup={() => setKonfirmasiSemua(false)} muat={muatSemua} />
    </section>
  );
}
