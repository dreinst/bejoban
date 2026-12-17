"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import { angka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DAFTAR_ALASAN, LABEL_ALASAN } from "../label";
import { PANJANG_KETERANGAN } from "../skema";
import type { AlasanSelisih, BarisOpnameDto } from "../tipe";
import { BadgeAlasan, TeksSelisih } from "./badge-opname";

/** Isian satu baris di layar, sebelum disimpan. Stok fisik berupa teks supaya input boleh kosong sementara. */
export type Isian = { stokFisik: string; alasanSelisih: AlasanSelisih | ""; keteranganSelisih: string };

export function isianDariServer(b: BarisOpnameDto): Isian {
  return {
    stokFisik: String(b.stokFisik),
    alasanSelisih: b.alasanSelisih ?? "",
    keteranganSelisih: b.keteranganSelisih ?? "",
  };
}

/** Selisih dari isian; null bila stok fisik belum berupa bilangan bulat ≥ 0. */
export function selisihIsian(isian: Isian, stokSistem: number): number | null {
  if (isian.stokFisik.trim() === "") return null;
  const fisik = Number(isian.stokFisik);
  if (!Number.isInteger(fisik) || fisik < 0) return null;
  return fisik - stokSistem;
}

/** Baris berselisih yang alasannya belum dipilih: disorot dan menghalangi kirim. */
export function belumBeralasan(isian: Isian, stokSistem: number): boolean {
  const selisih = selisihIsian(isian, stokSistem);
  return selisih !== null && selisih !== 0 && isian.alasanSelisih === "";
}

type PilihanAlasan = { value: AlasanSelisih | null; label: string };
const PILIHAN_ALASAN: PilihanAlasan[] = [
  { value: null, label: "Pilih alasan" },
  ...DAFTAR_ALASAN.map((a) => ({ value: a, label: LABEL_ALASAN[a] })),
];

export type PropsBaris = {
  baris: BarisOpnameDto;
  isian: Isian;
  ubah: (produkId: number, perubahan: Partial<Isian>) => void;
  hapus: (produkId: number) => void;
  sedangMenghapus: boolean;
};

/** Alasan terpilih tampil sebagai badge berwarna, sama dengan tampilan hanya-baca. */
function PilihAlasan({ baris, isian, ubah }: PropsBaris) {
  const kosong = isian.alasanSelisih === "";
  return (
    <Select
      items={PILIHAN_ALASAN}
      value={kosong ? null : isian.alasanSelisih}
      onValueChange={(v) => ubah(baris.produkId, { alasanSelisih: v ?? "" })}
    >
      <SelectTrigger size="lg" aria-label={`Alasan selisih ${baris.nama}`} aria-invalid={kosong ? true : undefined} className="w-full">
        <SelectValue>{(v: AlasanSelisih | null) => (v ? <BadgeAlasan alasan={v} /> : "Pilih alasan")}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {DAFTAR_ALASAN.map((a) => (
          <SelectItem key={a} value={a}>
            <BadgeAlasan alasan={a} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function InputFisik({ baris, isian, ubah, className }: PropsBaris & { className: string }) {
  const tidakSah = selisihIsian(isian, baris.stokSistem) === null;
  return (
    <Input
      type="number"
      inputMode="numeric"
      min={0}
      aria-label={`Stok fisik ${baris.nama}`}
      className={cn("text-right tabular-nums", className)}
      value={isian.stokFisik}
      aria-invalid={tidakSah ? true : undefined}
      onFocus={(e) => e.target.select()}
      onChange={(e) => ubah(baris.produkId, { stokFisik: e.target.value })}
    />
  );
}

function InputKeterangan({ baris, isian, ubah }: PropsBaris) {
  return (
    <Input
      aria-label={`Keterangan ${baris.nama}`}
      placeholder="Keterangan, opsional"
      maxLength={PANJANG_KETERANGAN}
      className="h-11"
      value={isian.keteranganSelisih}
      onChange={(e) => ubah(baris.produkId, { keteranganSelisih: e.target.value })}
    />
  );
}

function TombolHapus({ baris, hapus, sedangMenghapus }: PropsBaris) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11 shrink-0 text-fg-muted hover:text-fg-danger"
      aria-label={`Hapus ${baris.nama} dari opname`}
      disabled={sedangMenghapus}
      onClick={() => hapus(baris.produkId)}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}

function SelisihAtauStrip({ selisih }: { selisih: number | null }) {
  if (selisih === null) return <span className="text-fg-muted">–</span>;
  return <TeksSelisih selisih={selisih} />;
}

/** Satu baris tabel draf di layar lebar. Kolom alasan dan keterangan hanya berisi kontrol bila ada selisih. */
export function BarisTabelDraf(props: PropsBaris): React.JSX.Element {
  const { baris, isian } = props;
  const selisih = selisihIsian(isian, baris.stokSistem);
  const adaSelisih = selisih !== null && selisih !== 0;
  return (
    <TableRow className={cn(belumBeralasan(isian, baris.stokSistem) && "bg-warning-bg hover:bg-warning-bg")}>
      <TableCell className="min-w-44">
        <span className="flex min-w-0 flex-col">
          <span className="text-style-body-m-strong">{baris.nama}</span>
          <span className="text-style-caption text-fg-muted">
            {baris.kode} · {baris.kategori}
          </span>
        </span>
      </TableCell>
      <TableCell angka>{angka(baris.stokSistem)}</TableCell>
      <TableCell>
        <InputFisik {...props} className="h-11 w-20 text-style-body-m-strong" />
      </TableCell>
      <TableCell angka>
        <SelisihAtauStrip selisih={selisih} />
      </TableCell>
      <TableCell className="w-48">{adaSelisih ? <PilihAlasan {...props} /> : <span className="text-fg-muted">–</span>}</TableCell>
      <TableCell className="min-w-44">{adaSelisih ? <InputKeterangan {...props} /> : <span className="text-fg-muted">–</span>}</TableCell>
      <TableCell className="w-14">
        <TombolHapus {...props} />
      </TableCell>
    </TableRow>
  );
}

/** Kartu ponsel: sistem, input fisik besar, dan selisih sejajar; alasan baru muncul bila ada selisih. */
export function KartuDraf(props: PropsBaris): React.JSX.Element {
  const { baris, isian } = props;
  const selisih = selisihIsian(isian, baris.stokSistem);
  const adaSelisih = selisih !== null && selisih !== 0;
  const disorot = belumBeralasan(isian, baris.stokSistem);
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4",
        disorot && "border-warning-line bg-warning-bg",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="text-style-body-m-strong">{baris.nama}</span>
          <span className="text-style-caption text-fg-muted">
            {baris.kode} · {baris.kategori}
          </span>
        </span>
        <TombolHapus {...props} />
      </div>
      <div className="grid grid-cols-[1fr_7rem_1fr] items-end gap-3">
        <span className="flex flex-col">
          <span className="text-style-caption text-fg-muted">Sistem</span>
          <span className="text-style-h2 tabular-nums">{angka(baris.stokSistem)}</span>
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-style-caption text-fg-muted">Fisik</span>
          <InputFisik {...props} className="h-12 text-style-h1" />
        </span>
        <span className="flex flex-col items-end">
          <span className="text-style-caption text-fg-muted">Selisih</span>
          <span className="text-style-h2">
            <SelisihAtauStrip selisih={selisih} />
          </span>
        </span>
      </div>
      {adaSelisih ? (
        <div className="flex flex-col gap-2">
          <PilihAlasan {...props} />
          {disorot ? <span className="text-style-body-s text-warning-fg">Alasan wajib dipilih sebelum dikirim</span> : null}
          <InputKeterangan {...props} />
        </div>
      ) : null}
    </li>
  );
}
