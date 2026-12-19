"use client";

import { useState } from "react";
import { NavigasiHalaman } from "@/features/produk/komponen/keadaan";
import { KotakCari, PilihSaringan, type Pilihan } from "@/features/produk/komponen/saringan-produk";
import type { SaringanBaris } from "../isian";

export type { SaringanBaris };

/** "Muat semua" bisa menghasilkan ratusan baris; dirender per halaman supaya input tetap ringan. */
export const PER_HALAMAN_BARIS = 50;

const PILIHAN_DRAF: Pilihan<SaringanBaris>[] = [
  { value: null, label: "Semua produk" },
  { value: "berselisih", label: "Berselisih" },
  { value: "tanpa-alasan", label: "Belum beralasan" },
];

const PILIHAN_BACA: Pilihan<SaringanBaris>[] = [
  { value: null, label: "Semua produk" },
  { value: "berselisih", label: "Berselisih" },
];

export type BarisDisaring = { kode: string; nama: string };

/** Cocok bila kata kosong atau ada di kode/nama produk. */
export function cocokKata(b: BarisDisaring, kata: string): boolean {
  const dicari = kata.trim().toLowerCase();
  if (dicari === "") return true;
  return b.kode.toLowerCase().includes(dicari) || b.nama.toLowerCase().includes(dicari);
}

type Cocok<T> = (b: T, saringan: SaringanBaris | null) => boolean;

export type HasilSaringBaris<T> = {
  kata: string;
  cari: (kata: string) => void;
  saringan: SaringanBaris | null;
  saring: (saringan: SaringanBaris | null) => void;
  halaman: number;
  setHalaman: (halaman: number) => void;
  tersaring: T[];
  tampil: T[];
};

/** Pencarian, saringan, dan halaman baris opname di klien (semua baris sudah ada di detail). */
export function useSaringBaris<T extends BarisDisaring>(
  baris: T[],
  cocok: Cocok<T>,
  saringanAwal: SaringanBaris | null,
): HasilSaringBaris<T> {
  const [kata, setKata] = useState("");
  const [saringan, setSaringan] = useState<SaringanBaris | null>(saringanAwal);
  const [halaman, setHalaman] = useState(1);
  const tersaring = baris.filter((b) => cocokKata(b, kata) && cocok(b, saringan));
  const awal = (halaman - 1) * PER_HALAMAN_BARIS;

  return {
    kata,
    cari: (v) => {
      setKata(v);
      setHalaman(1);
    },
    saringan,
    saring: (v) => {
      setSaringan(v);
      setHalaman(1);
    },
    halaman,
    setHalaman,
    tersaring,
    tampil: tersaring.slice(awal, awal + PER_HALAMAN_BARIS),
  };
}

type PropsAlat = { judul: string; jumlah: number; hasil: HasilSaringBaris<BarisDisaring>; untukDraf: boolean };

/** Judul bagian, kotak cari, dan saringan di atas tabel baris. */
export function AlatBaris({ judul, jumlah, hasil, untukDraf }: PropsAlat): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <h2 className="text-style-h4">
        {judul} ({jumlah})
      </h2>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem] lg:flex">
        <KotakCari kata={hasil.kata} ubah={hasil.cari} placeholder="Cari kode atau nama" label="Cari produk" className="lg:w-72" />
        <PilihSaringan
          label="Saring baris"
          nilai={hasil.saringan}
          pilihan={untukDraf ? PILIHAN_DRAF : PILIHAN_BACA}
          ganti={hasil.saring}
          className="lg:w-48"
        />
      </div>
    </div>
  );
}

export function NavigasiBaris({ hasil }: { hasil: HasilSaringBaris<BarisDisaring> }): React.JSX.Element {
  return (
    <NavigasiHalaman halaman={hasil.halaman} total={hasil.tersaring.length} per={PER_HALAMAN_BARIS} pindah={hasil.setHalaman} />
  );
}
