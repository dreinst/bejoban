"use client";

import { SearchIcon, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useDaftarKategori } from "../hooks";
import type { KategoriDto } from "../tipe";

type StatusAktif = "true" | "false";

/** null berarti "semua" dan sekaligus menjadi label placeholder di Select. */
export type Saringan = { kategoriId: number | null; aktif: StatusAktif | null; menipis: boolean };
export const SARINGAN_AWAL: Saringan = { kategoriId: null, aktif: null, menipis: false };

const PILIHAN_STATUS: Pilihan<StatusAktif>[] = [
  { value: null, label: "Semua status" },
  { value: "true", label: "Aktif" },
  { value: "false", label: "Nonaktif" },
];

export type Pilihan<T> = { value: T | null; label: ReactNode };

type Props = {
  kata: string;
  setKata: (v: string) => void;
  saringan: Saringan;
  ubah: (s: Partial<Saringan>) => void;
};

function jumlahSaringanAktif(s: Saringan): number {
  return [s.kategoriId !== null, s.aktif !== null, s.menipis].filter(Boolean).length;
}

/** Dropdown saringan bergaya Select shadcn. Dipakai juga oleh halaman peringatan supaya saringan seragam. */
export function PilihSaringan<T>(props: {
  label: string;
  nilai: T | null;
  pilihan: Pilihan<T>[];
  ganti: (nilai: T | null) => void;
  className: string;
}) {
  return (
    <Select items={props.pilihan} value={props.nilai} onValueChange={(v) => props.ganti(v)}>
      <SelectTrigger size="lg" aria-label={props.label} className={cn("w-full", props.className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {props.pilihan.map((p) => (
          <SelectItem key={String(p.value)} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type PropsKotakCari = { kata: string; ubah: (kata: string) => void; placeholder: string; label: string; className?: string };

/** Kotak cari berikon. Pencariannya jalan sendiri saat mengetik (penundaan diatur pemanggil), tanpa tombol Cari. */
export function KotakCari({ kata, ubah, placeholder, label, className }: PropsKotakCari) {
  return (
    <InputGroup role="search" className={cn("h-11", className)}>
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={kata}
        onChange={(e) => ubah(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
    </InputGroup>
  );
}

/**
 * Saklar, bukan tombol biasa, supaya jelas bisa dinyalakan dan dimatikan. Seluruh kotak adalah label,
 * jadi klik di mana pun di dalamnya ikut mengganti saklar.
 */
function SaklarMenipis({ aktif, ganti }: { aktif: boolean; ganti: (aktif: boolean) => void }) {
  return (
    <label
      className={cn(
        "flex h-11 w-fit cursor-pointer items-center gap-2 rounded-md border px-3 text-style-body-m transition-colors select-none",
        aktif ? "border-accent bg-accent-subtle" : "border-border-input bg-surface hover:bg-hover",
      )}
    >
      <Switch checked={aktif} onCheckedChange={(v) => ganti(v)} />
      <TriangleAlert aria-hidden className={cn("size-4", aktif ? "text-accent-fg" : "text-fg-muted")} />
      Hanya stok menipis
    </label>
  );
}

/**
 * Kategori nonaktif tetap bisa dipilih karena produk lamanya masih tampil di daftar, tetapi ditaruh
 * di bawah dan diberi badge supaya tidak dikira masih aktif. Dipakai juga halaman batas minimum.
 */
export function pilihanKategori(kategori: KategoriDto[]): Pilihan<number>[] {
  const aktif = kategori.filter((k) => k.aktif).map((k) => ({ value: k.id, label: k.nama }));
  const nonaktif = kategori
    .filter((k) => !k.aktif)
    .map((k) => ({
      value: k.id,
      label: (
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{k.nama}</span>
          <Badge variant="destructive">Nonaktif</Badge>
        </span>
      ),
    }));
  return [{ value: null, label: "Semua kategori" }, ...aktif, ...nonaktif];
}

function PilihanSaringan({ saringan, ubah }: Pick<Props, "saringan" | "ubah">) {
  const kategori = useDaftarKategori();
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:flex">
        <PilihSaringan
          label="Kategori"
          nilai={saringan.kategoriId}
          pilihan={pilihanKategori(kategori.data ?? [])}
          ganti={(kategoriId) => ubah({ kategoriId })}
          className="md:w-48"
        />
        <PilihSaringan
          label="Status"
          nilai={saringan.aktif}
          pilihan={PILIHAN_STATUS}
          ganti={(aktif) => ubah({ aktif })}
          className="md:w-40"
        />
      </div>
      <SaklarMenipis aktif={saringan.menipis} ganti={(menipis) => ubah({ menipis })} />
    </>
  );
}

/**
 * Cari dan saringan daftar produk. Di HP saringan disembunyikan di balik tombol "Saring"
 * supaya daftar tidak terdorong jauh ke bawah; di layar lebar selalu tampil sebaris.
 */
export function BarisSaringan({ kata, setKata, saringan, ubah }: Props) {
  const [terbuka, setTerbuka] = useState(false);
  const jumlahAktif = jumlahSaringanAktif(saringan);
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <div className="flex gap-2 md:contents">
        <KotakCari
          kata={kata}
          ubah={setKata}
          placeholder="Cari kode, nama, merek"
          label="Cari produk berdasarkan kode, nama, merek, ukuran, atau barcode"
          className="md:w-auto md:min-w-64 md:flex-1"
        />
        <Button
          variant="outline"
          aria-expanded={terbuka}
          aria-controls="pilihan-saringan-produk"
          onClick={() => setTerbuka(!terbuka)}
          className="h-11 shrink-0 md:hidden"
        >
          <SlidersHorizontal aria-hidden />
          {jumlahAktif > 0 ? `Saring (${jumlahAktif})` : "Saring"}
        </Button>
      </div>
      <div
        id="pilihan-saringan-produk"
        className={cn("flex-col gap-3 md:flex md:shrink-0 md:flex-row md:items-center", terbuka ? "flex" : "hidden")}
      >
        <PilihanSaringan saringan={saringan} ubah={ubah} />
      </div>
    </div>
  );
}
