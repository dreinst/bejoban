"use client";

import { CircleCheckIcon, CircleXIcon, ClipboardCheckIcon, ClockIcon, PencilLineIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import { useRingkasanPeringatan } from "@/features/peringatan/hooks";
import { KELAS_TOMBOL_ORANYE_MUDA } from "@/features/peringatan/komponen/gaya";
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
import { cn } from "@/lib/utils";
import { useDaftarPengajuan, useRingkasanPengajuan, useRingkasanTinjauan, useSegarkanPengajuanRealtime } from "../hooks";
import type { FilterPengajuan, StatusPengajuan } from "../tipe";
import { KartuPengajuan } from "./kartu-pengajuan";
import { LABEL_STATUS } from "./label";

const PER_HALAMAN = 30;
const URUTAN_TAB: StatusPengajuan[] = ["menunggu", "disetujui", "ditolak"];
const IKON_TAB: Record<StatusPengajuan, LucideIcon> = {
  menunggu: ClockIcon,
  disetujui: CircleCheckIcon,
  ditolak: CircleXIcon,
};

/** Di HP daftar tab selebar layar dan setiap tab setinggi 44 px (bingkai dan padding daftar memakan 9 px). */
const KELAS_DAFTAR_TAB = "w-full max-sm:group-data-horizontal/tabs:h-[3.375rem] sm:w-fit";
const KELAS_TAB = "flex-1 max-sm:px-2.5 sm:flex-none";
const KELAS_ANGKA = "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-style-caption-strong leading-none tracking-normal";

const KOSONG: Record<StatusPengajuan, { judul: string; keterangan: string }> = {
  menunggu: {
    judul: "Tidak ada yang menunggu",
    keterangan: "Pengajuan harga baru akan muncul di sini tanpa perlu memuat ulang.",
  },
  disetujui: { judul: "Belum ada yang disetujui", keterangan: "Pengajuan yang disetujui owner akan tampil di sini." },
  ditolak: { judul: "Belum ada yang ditolak", keterangan: "Pengajuan yang ditolak owner akan tampil di sini." },
};

type Saringan = { q: string; cabangId: number | null };

function DaftarPengajuan({ filter, adaSaringan }: { filter: FilterPengajuan; adaSaringan: boolean }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = useDaftarPengajuan({ ...filter, halaman, per: PER_HALAMAN });
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat pengajuan..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0 && adaSaringan) {
    return <KeadaanKosong judul="Tidak ada yang cocok" keterangan="Coba kata lain atau pilih semua cabang." />;
  }
  const status = filter.status ?? "menunggu";
  if (data.length === 0) return <KeadaanKosong {...KOSONG[status]} />;
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-busy={daftar.isPlaceholderData}
        className={cn("grid gap-3 lg:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}
      >
        {data.map((p) => (
          <li key={p.id}>
            <KartuPengajuan p={p} />
          </li>
        ))}
      </ul>
      <NavigasiHalaman halaman={halaman} total={daftar.data.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
    </div>
  );
}

/** Owner: aksi utama mengubah harga sendiri, tinjauan sebagai tautan kedua dengan jumlah yang belum ditinjau. */
function AksiKepala({ sudahOwner }: { sudahOwner: boolean }) {
  const tinjauan = useRingkasanTinjauan({ aktif: sudahOwner });
  const belum = tinjauan.data?.belumDitinjau ?? 0;
  if (!sudahOwner) {
    return (
      <Link href="/harga/ajukan" className={buttonVariants({ className: "h-11" })}>
        <PencilLineIcon aria-hidden />
        Ajukan harga
      </Link>
    );
  }
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
      <Link href="/harga/tinjauan" className={buttonVariants({ variant: "outline", className: KELAS_TOMBOL_ORANYE_MUDA })}>
        <ClipboardCheckIcon aria-hidden />
        <span className="sm:hidden">Tinjauan</span>
        <span className="max-sm:hidden">Tinjauan transaksi</span>
        {belum > 0 ? <span className={cn(KELAS_ANGKA, "bg-accent text-on-accent")}>{belum}</span> : null}
      </Link>
      <Link href="/harga/ajukan" className={buttonVariants({ className: "h-11" })}>
        <PencilLineIcon aria-hidden />
        <span className="sm:hidden">Ubah harga</span>
        <span className="max-sm:hidden">Ubah harga batch</span>
      </Link>
    </div>
  );
}

function pilihanCabang(perCabang: { cabangId: number; nama: string }[]): Pilihan<number>[] {
  return [{ value: null, label: "Semua cabang" }, ...perCabang.map((c) => ({ value: c.cabangId, label: c.nama }))];
}

/** Cabang hanya untuk owner; admin selalu dibatasi ke cabangnya oleh server. */
function BarisSaringan(props: { saringan: Saringan; ubah: (s: Partial<Saringan>) => void; sudahOwner: boolean }) {
  const cabang = useRingkasanPeringatan();
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <KotakCari
        kata={props.saringan.q}
        ubah={(q) => props.ubah({ q })}
        placeholder="Cari nama atau kode produk"
        label="Cari produk"
        className="md:w-80"
      />
      {props.sudahOwner ? (
        <PilihSaringan
          label="Cabang"
          nilai={props.saringan.cabangId}
          pilihan={pilihanCabang(cabang.data?.perCabang ?? [])}
          ganti={(cabangId) => props.ubah({ cabangId })}
          className="md:w-52"
        />
      ) : null}
    </div>
  );
}

function bacaTab(nilai: unknown): StatusPengajuan {
  return URUTAN_TAB.find((s) => s === nilai) ?? "menunggu";
}

function TombolTab({ status, jumlah }: { status: StatusPengajuan; jumlah: number | undefined }) {
  const Ikon = IKON_TAB[status];
  // Hanya yang menunggu berwarna oranye, karena hanya itu yang perlu ditindaklanjuti.
  const warna = status === "menunggu" ? "bg-accent text-on-accent" : "bg-surface-subtle text-fg-muted";
  return (
    <TabsTrigger value={status} className={KELAS_TAB}>
      {/* Ikon disembunyikan di HP supaya ketiga tab muat di 360 px. */}
      <Ikon aria-hidden className="max-sm:hidden" />
      {LABEL_STATUS[status]}
      {jumlah ? <span className={cn(KELAS_ANGKA, warna)}>{jumlah}</span> : null}
    </TabsTrigger>
  );
}

/** Admin hanya melihat pengajuan cabangnya (dibatasi server). */
export function LayarHarga({ peran }: { peran: Peran }) {
  useSegarkanPengajuanRealtime();
  const ringkasan = useRingkasanPengajuan();
  const [tab, setTab] = useState<StatusPengajuan>("menunggu");
  const [saringan, setSaringan] = useState<Saringan>({ q: "", cabangId: null });
  const q = useNilaiTertunda(saringan.q).trim();
  const sudahOwner = peran === "owner";
  const adaSaringan = q !== "" || saringan.cabangId !== null;

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul={sudahOwner ? "Persetujuan harga" : "Pengajuan harga"}
        keterangan="Harga jual batch baru berlaku setelah disetujui owner. Selama menunggu atau bila ditolak, harga lama tetap dipakai."
        aksi={<AksiKepala sudahOwner={sudahOwner} />}
      />
      <Tabs value={tab} onValueChange={(v) => setTab(bacaTab(v))} className="gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList className={KELAS_DAFTAR_TAB}>
            {URUTAN_TAB.map((s) => (
              <TombolTab key={s} status={s} jumlah={ringkasan.data?.perStatus[s]} />
            ))}
          </TabsList>
          <BarisSaringan saringan={saringan} ubah={(s) => setSaringan((lama) => ({ ...lama, ...s }))} sudahOwner={sudahOwner} />
        </div>
        {URUTAN_TAB.map((s) => {
          const filter: FilterPengajuan = { status: s, q: q || undefined, cabangId: saringan.cabangId ?? undefined };
          return (
            <TabsContent key={s} value={s}>
              {/* key mengembalikan ke halaman 1 setiap saringan berubah */}
              <DaftarPengajuan key={JSON.stringify(filter)} filter={filter} adaSaringan={adaSaringan} />
            </TabsContent>
          );
        })}
      </Tabs>
    </main>
  );
}
