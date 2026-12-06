"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import { useDaftarPengajuan, useRingkasanPengajuan, useSegarkanPengajuanRealtime } from "../hooks";
import type { StatusPengajuan } from "../tipe";
import { KartuPengajuan } from "./kartu-pengajuan";
import { LABEL_STATUS } from "./label";

const PER_HALAMAN = 30;
const URUTAN_TAB: StatusPengajuan[] = ["menunggu", "disetujui", "ditolak"];

const KOSONG: Record<StatusPengajuan, { judul: string; keterangan: string }> = {
  menunggu: {
    judul: "Tidak ada yang menunggu",
    keterangan: "Pengajuan harga baru akan muncul di sini tanpa perlu memuat ulang.",
  },
  disetujui: { judul: "Belum ada yang disetujui", keterangan: "Pengajuan yang disetujui owner akan tampil di sini." },
  ditolak: { judul: "Belum ada yang ditolak", keterangan: "Pengajuan yang ditolak owner akan tampil di sini." },
};

function Navigasi({ halaman, total, pindah }: { halaman: number; total: number; pindah: (h: number) => void }) {
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
  if (jumlahHalaman === 1) return null;
  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Halaman">
      <Button variant="outline" className="h-11" disabled={halaman <= 1} onClick={() => pindah(halaman - 1)}>
        Sebelumnya
      </Button>
      <span className="text-style-body-s text-fg-muted">
        Halaman {halaman} dari {jumlahHalaman}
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

function DaftarPengajuan({ status }: { status: StatusPengajuan }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = useDaftarPengajuan({ status, halaman, per: PER_HALAMAN });
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat pengajuan..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0) return <KeadaanKosong {...KOSONG[status]} />;
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-busy={daftar.isPlaceholderData}
        className={cn("grid gap-3 md:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}
      >
        {data.map((p) => (
          <li key={p.id}>
            <KartuPengajuan p={p} />
          </li>
        ))}
      </ul>
      <Navigasi halaman={halaman} total={daftar.data.meta?.total ?? 0} pindah={setHalaman} />
    </div>
  );
}

function AksiKepala({ sudahOwner }: { sudahOwner: boolean }) {
  if (sudahOwner) {
    return (
      <div className="flex flex-wrap gap-2">
        <Link href="/harga/tinjauan" className={buttonVariants({ variant: "outline", className: "h-11" })}>
          Tinjauan transaksi
        </Link>
        <Link href="/harga/ajukan" className={buttonVariants({ variant: "outline", className: "h-11" })}>
          Ubah harga batch
        </Link>
      </div>
    );
  }
  return (
    <Link href="/harga/ajukan" className={buttonVariants({ className: "h-11" })}>
      Ajukan harga
    </Link>
  );
}

function bacaTab(nilai: unknown): StatusPengajuan {
  return URUTAN_TAB.find((s) => s === nilai) ?? "menunggu";
}

/** Admin hanya melihat pengajuan cabangnya (dibatasi server). */
export function LayarHarga({ peran }: { peran: Peran }) {
  useSegarkanPengajuanRealtime();
  const ringkasan = useRingkasanPengajuan();
  const [tab, setTab] = useState<StatusPengajuan>("menunggu");
  const sudahOwner = peran === "owner";

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul={sudahOwner ? "Persetujuan harga" : "Pengajuan harga"}
        keterangan="Harga jual batch baru berlaku setelah disetujui owner. Selama menunggu atau bila ditolak, harga lama tetap dipakai."
        aksi={<AksiKepala sudahOwner={sudahOwner} />}
      />
      <Tabs value={tab} onValueChange={(v) => setTab(bacaTab(v))}>
        <TabsList>
          {URUTAN_TAB.map((s) => (
            <TabsTrigger key={s} value={s} className="flex-none gap-1.5 px-3">
              {LABEL_STATUS[s]}
              <span className="text-style-caption text-fg-muted">{ringkasan.data?.perStatus[s] ?? ""}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {URUTAN_TAB.map((s) => (
          <TabsContent key={s} value={s} className="pt-2">
            <DaftarPengajuan status={s} />
          </TabsContent>
        ))}
      </Tabs>
    </main>
  );
}
