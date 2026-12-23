"use client";

import { PlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { PilihRentangTanggal, type RentangTanggal } from "@/components/ui/pilih-tanggal";
import type { Peran } from "@/features/auth/peran";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { KotakCari, PilihSaringan, type Pilihan } from "@/features/produk/komponen/saringan-produk";
import { pesanGalat } from "@/lib/api-klien";
import { useNilaiTertunda } from "@/lib/tunda";
import { useDaftarBarangMasuk, useProdukBaris, useSegarkanBarangMasukRealtime } from "../hooks";
import type { FilterBarangMasuk } from "../tipe";
import { KartuBarangMasuk, TabelBarangMasuk } from "./daftar-barang-masuk";
import type { PilihanCabang } from "./kepala-dokumen";
import { PilihProduk } from "./pilih-produk";

const PER_HALAMAN = 20;

type Saringan = RentangTanggal & { cabangId: number | null; produkId: number | null };
const SARINGAN_AWAL: Saringan = { dari: "", sampai: "", cabangId: null, produkId: null };

function keFilter(pemasok: string, s: Saringan, halaman: number): FilterBarangMasuk {
  return {
    pemasok: pemasok.trim() || undefined,
    dari: s.dari || undefined,
    sampai: s.sampai || undefined,
    cabangId: s.cabangId ?? undefined,
    produkId: s.produkId ?? undefined,
    halaman,
    per: PER_HALAMAN,
  };
}

function adaSaringanAktif(pemasok: string, s: Saringan): boolean {
  return pemasok.trim() !== "" || s.dari !== "" || s.cabangId !== null || s.produkId !== null;
}

function pilihanCabang(cabang: PilihanCabang[]): Pilihan<number>[] {
  return [{ value: null, label: "Semua cabang" }, ...cabang.map((c) => ({ value: c.id, label: c.nama }))];
}

/** Dokumen yang memuat produk tertentu. Label diambil dari data produk supaya tetap tampil setelah dipilih. */
function SaringanProduk({ produkId, ubah }: { produkId: number | null; ubah: (produkId: number | null) => void }) {
  const produk = useProdukBaris(produkId);
  const label = produk.data ? `${produk.data.kode} · ${produk.data.nama}` : null;
  return (
    <div className="flex min-w-0 gap-2 md:w-64">
      <div className="min-w-0 flex-1">
        <PilihProduk labelTerpilih={label} pilih={ubah} labelKosong="Semua produk" />
      </div>
      {produkId !== null ? (
        <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Hapus saringan produk" onClick={() => ubah(null)}>
          <XIcon aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}

function BarisSaringan(props: {
  pemasok: string;
  setPemasok: (v: string) => void;
  saringan: Saringan;
  ubah: (s: Partial<Saringan>) => void;
  cabang: PilihanCabang[] | null;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <KotakCari
        kata={props.pemasok}
        ubah={props.setPemasok}
        placeholder="Cari pemasok"
        label="Cari pemasok"
        className="md:w-64"
      />
      <SaringanProduk produkId={props.saringan.produkId} ubah={(produkId) => props.ubah({ produkId })} />
      <div className="grid gap-3 sm:grid-cols-2 md:flex">
        <PilihRentangTanggal nilai={props.saringan} ubah={props.ubah} className="md:w-72" />
        {props.cabang ? (
          <PilihSaringan
            label="Cabang"
            nilai={props.saringan.cabangId}
            pilihan={pilihanCabang(props.cabang)}
            ganti={(cabangId) => props.ubah({ cabangId })}
            className="md:w-44"
          />
        ) : null}
      </div>
    </div>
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
  const adaSaringan = adaSaringanAktif(pemasokTertunda, saringan);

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
        keterangan="Setiap produk yang diterima membentuk batch baru dengan harga beli dan harga jualnya sendiri."
        aksi={
          <Link href="/barang-masuk/baru" className={buttonVariants({ className: "h-11" })}>
            <PlusIcon aria-hidden />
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
      <NavigasiHalaman halaman={halaman} total={daftar.data?.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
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
