"use client";

import { ChevronLeft, ChevronRight, Plus, Tags } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { pesanGalat } from "@/lib/api-klien";
import type { Peran } from "@/features/auth/peran";
import { useDaftarProduk, useSegarkanMasterRealtime } from "../hooks";
import type { FilterProduk, ProdukDto } from "../tipe";
import { KartuProduk, TabelProduk, type CabangKolom } from "./daftar-produk";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "./keadaan";
import { BarisSaringan, SARINGAN_AWAL, type Saringan } from "./saringan-produk";

const JEDA_CARI_MS = 300;
const PER_HALAMAN = 20;

/** Nilai yang baru berubah setelah pengguna berhenti mengetik. */
function useNilaiTertunda(nilai: string): string {
  const [tertunda, setTertunda] = useState(nilai);
  useEffect(() => {
    const t = setTimeout(() => setTertunda(nilai), JEDA_CARI_MS);
    return () => clearTimeout(t);
  }, [nilai]);
  return tertunda;
}

function keFilter(q: string, s: Saringan, halaman: number): FilterProduk {
  return {
    q: q.trim() || undefined,
    kategoriId: s.kategoriId ?? undefined,
    aktif: s.aktif ?? undefined,
    menipis: s.menipis ? "true" : undefined,
    halaman,
    per: PER_HALAMAN,
  };
}

/** Kolom cabang diambil dari stok produk di halaman ini (produk jasa tidak punya stok). */
function cabangDariData(data: ProdukDto[]): CabangKolom[] {
  const cabang = new Map<number, string>();
  for (const p of data) for (const s of p.stok) cabang.set(s.cabangId, s.cabang);
  return [...cabang].map(([id, nama]) => ({ id, nama })).sort((a, b) => a.id - b.id);
}

function Navigasi({ halaman, total, pindah }: { halaman: number; total: number; pindah: (h: number) => void }) {
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
  if (jumlahHalaman === 1) return null;
  return (
    <nav className="grid grid-cols-2 items-center gap-3 md:flex md:justify-between" aria-label="Halaman">
      <Button variant="outline" className="h-11" disabled={halaman <= 1} onClick={() => pindah(halaman - 1)}>
        <ChevronLeft aria-hidden />
        Sebelumnya
      </Button>
      <span className="order-first col-span-2 text-center text-style-body-s text-fg-muted md:order-none">
        Halaman {halaman} dari {jumlahHalaman} · {total} produk
      </span>
      <Button
        variant="outline"
        className="h-11"
        disabled={halaman >= jumlahHalaman}
        onClick={() => pindah(halaman + 1)}
      >
        Berikutnya
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}

/** Kategori dan produk baru hanya dikelola owner; admin melihat daftar saja. */
function AksiOwner() {
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href="/kategori"
        className={buttonVariants({
          variant: "outline",
          className: "h-11 border-accent-line bg-accent-subtle text-accent-fg hover:border-accent hover:bg-accent-subtle",
        })}
      >
        <Tags aria-hidden />
        Kelola kategori
      </Link>
      <Link href="/produk/baru" className={buttonVariants({ className: "h-11" })}>
        <Plus aria-hidden />
        Tambah produk
      </Link>
    </div>
  );
}

export function LayarProduk({ peran }: { peran: Peran }) {
  useSegarkanMasterRealtime();
  const [kata, setKata] = useState("");
  const [saringan, setSaringan] = useState<Saringan>(SARINGAN_AWAL);
  const [halaman, setHalaman] = useState(1);
  const q = useNilaiTertunda(kata);
  const daftar = useDaftarProduk(keFilter(q, saringan, halaman));
  const adaSaringan = q.trim() !== "" || saringan.kategoriId !== null || saringan.aktif !== null || saringan.menipis;

  const ubahSaringan = (s: Partial<Saringan>) => {
    setSaringan((lama) => ({ ...lama, ...s }));
    setHalaman(1);
  };
  const ubahKata = (v: string) => {
    setKata(v);
    setHalaman(1);
  };

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Produk"
        keterangan="Stok dalam pcs untuk kedua cabang."
        aksi={peran === "owner" ? <AksiOwner /> : null}
      />
      <BarisSaringan kata={kata} setKata={ubahKata} saringan={saringan} ubah={ubahSaringan} />
      <IsiDaftar daftar={daftar} adaSaringan={adaSaringan} />
      <Navigasi halaman={halaman} total={daftar.data?.meta?.total ?? 0} pindah={setHalaman} />
    </main>
  );
}

function IsiDaftar({ daftar, adaSaringan }: { daftar: ReturnType<typeof useDaftarProduk>; adaSaringan: boolean }) {
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat produk..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0 && adaSaringan) {
    return <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata kunci atau saringan lain." />;
  }
  if (data.length === 0) {
    return <KeadaanKosong judul="Belum ada produk" keterangan="Owner menambahkan produk lewat tombol Tambah produk." />;
  }
  const cabang = cabangDariData(data);
  return (
    <div aria-busy={daftar.isPlaceholderData} className={daftar.isPlaceholderData ? "opacity-60" : undefined}>
      <TabelProduk data={data} cabang={cabang} />
      <KartuProduk data={data} cabang={cabang} />
    </div>
  );
}
