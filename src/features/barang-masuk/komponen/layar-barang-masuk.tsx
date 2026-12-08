"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarBarangMasuk, useSegarkanBarangMasukRealtime } from "../hooks";
import type { FilterBarangMasuk } from "../tipe";
import { KartuBarangMasuk, TabelBarangMasuk } from "./daftar-barang-masuk";

const JEDA_CARI_MS = 300;
const PER_HALAMAN = 20;

import type { PilihanCabang } from "./kepala-dokumen";

type Saringan = { dari: string; sampai: string; cabangId: string };
const SARINGAN_AWAL: Saringan = { dari: "", sampai: "", cabangId: "" };

function useNilaiTertunda(nilai: string): string {
  const [tertunda, setTertunda] = useState(nilai);
  useEffect(() => {
    const t = setTimeout(() => setTertunda(nilai), JEDA_CARI_MS);
    return () => clearTimeout(t);
  }, [nilai]);
  return tertunda;
}

function keFilter(pemasok: string, s: Saringan, halaman: number): FilterBarangMasuk {
  return {
    pemasok: pemasok.trim() || undefined,
    dari: s.dari || undefined,
    sampai: s.sampai || undefined,
    cabangId: s.cabangId ? Number(s.cabangId) : undefined,
    halaman,
    per: PER_HALAMAN,
  };
}

function BarisSaringan(props: {
  pemasok: string;
  setPemasok: (v: string) => void;
  saringan: Saringan;
  ubah: (s: Partial<Saringan>) => void;
  cabang: PilihanCabang[] | null;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      <Input
        type="search"
        value={props.pemasok}
        onChange={(e) => props.setPemasok(e.target.value)}
        placeholder="Cari pemasok"
        aria-label="Cari pemasok"
        className="h-11 md:max-w-xs"
      />
      <div className="grid grid-cols-2 gap-3 md:flex">
        <Input
          type="date"
          label="Dari"
          value={props.saringan.dari}
          onChange={(e) => props.ubah({ dari: e.target.value })}
        />
        <Input
          type="date"
          label="Sampai"
          value={props.saringan.sampai}
          onChange={(e) => props.ubah({ sampai: e.target.value })}
        />
      </div>
      {props.cabang ? (
        <NativeSelect
          size="lg"
          aria-label="Cabang"
          value={props.saringan.cabangId}
          onChange={(e) => props.ubah({ cabangId: e.target.value })}
          className="w-full md:w-48"
        >
          <NativeSelectOption value="">Semua cabang</NativeSelectOption>
          {props.cabang.map((c) => (
            <NativeSelectOption key={c.id} value={String(c.id)}>
              {c.nama}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : null}
    </div>
  );
}

function Navigasi({ halaman, total, pindah }: { halaman: number; total: number; pindah: (h: number) => void }) {
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
  if (jumlahHalaman === 1) return null;
  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Halaman">
      <Button variant="outline" className="h-11" disabled={halaman <= 1} onClick={() => pindah(halaman - 1)}>
        Sebelumnya
      </Button>
      <span className="text-style-body-s text-fg-muted">
        Halaman {halaman} dari {jumlahHalaman} · {total} dokumen
      </span>
      <Button
        variant="outline"
        className="h-11"
        disabled={halaman >= jumlahHalaman}
        onClick={() => pindah(halaman + 1)}
      >
        Berikutnya
      </Button>
    </nav>
  );
}

/** `cabang` hanya diisi untuk owner (admin selalu melihat cabangnya sendiri). */
export function LayarBarangMasuk({ peran, cabang }: { peran: Peran; cabang: PilihanCabang[] }) {
  useSegarkanBarangMasukRealtime();
  const [pemasok, setPemasok] = useState("");
  const [saringan, setSaringan] = useState<Saringan>(SARINGAN_AWAL);
  const [halaman, setHalaman] = useState(1);
  const pemasokTertunda = useNilaiTertunda(pemasok);
  const daftar = useDaftarBarangMasuk(keFilter(pemasokTertunda, saringan, halaman));
  const adaSaringan = pemasokTertunda.trim() !== "" || Object.values(saringan).some((v) => v !== "");

  const ubahSaringan = (s: Partial<Saringan>) => {
    setSaringan((lama) => ({ ...lama, ...s }));
    setHalaman(1);
  };
  const ubahPemasok = (v: string) => {
    setPemasok(v);
    setHalaman(1);
  };

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Barang masuk"
        keterangan="Setiap baris membentuk batch baru dengan harga beli dan harga jualnya sendiri."
        aksi={
          <Link href="/barang-masuk/baru" className={buttonVariants({ className: "h-11" })}>
            Catat barang masuk
          </Link>
        }
      />
      <BarisSaringan
        pemasok={pemasok}
        setPemasok={ubahPemasok}
        saringan={saringan}
        ubah={ubahSaringan}
        cabang={peran === "owner" ? cabang : null}
      />
      <IsiDaftar daftar={daftar} adaSaringan={adaSaringan} />
      <Navigasi halaman={halaman} total={daftar.data?.meta?.total ?? 0} pindah={setHalaman} />
    </main>
  );
}

function IsiDaftar(props: { daftar: ReturnType<typeof useDaftarBarangMasuk>; adaSaringan: boolean }) {
  const { daftar } = props;
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat barang masuk..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0 && props.adaSaringan) {
    return <KeadaanKosong judul="Dokumen tidak ditemukan" keterangan="Coba rentang tanggal atau saringan lain." />;
  }
  if (data.length === 0) {
    return (
      <KeadaanKosong
        judul="Belum ada barang masuk"
        keterangan="Catat penerimaan barang pertama lewat tombol Catat barang masuk."
      />
    );
  }
  return (
    <div aria-busy={daftar.isPlaceholderData} className={daftar.isPlaceholderData ? "opacity-60" : undefined}>
      <TabelBarangMasuk data={data} />
      <KartuBarangMasuk data={data} />
    </div>
  );
}
