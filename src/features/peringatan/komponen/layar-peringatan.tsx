"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import {
  useDaftarPeringatan,
  useRingkasanPeringatan,
  useSegarkanPeringatanRealtime,
  useSorotanPeringatanBaru,
} from "../hooks";
import type { StatusPeringatan } from "../tipe";
import { KartuPeringatan } from "./kartu-peringatan";

const PER_HALAMAN = 30;

function SaringanCabang({ cabangId, ubah }: { cabangId: string; ubah: (v: string) => void }) {
  const ringkasan = useRingkasanPeringatan();
  return (
    <NativeSelect
      size="lg"
      aria-label="Cabang"
      value={cabangId}
      onChange={(e) => ubah(e.target.value)}
      className="w-full md:w-56"
    >
      <NativeSelectOption value="">Semua cabang</NativeSelectOption>
      {(ringkasan.data?.perCabang ?? []).map((c) => (
        <NativeSelectOption key={c.cabangId} value={String(c.cabangId)}>
          {c.nama} ({c.jumlah} aktif)
        </NativeSelectOption>
      ))}
    </NativeSelect>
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

function KosongPeringatan({ status }: { status: StatusPeringatan }) {
  if (status === "ditutup") {
    return (
      <KeadaanKosong
        judul="Belum ada riwayat"
        keterangan="Peringatan yang tertutup dalam 30 hari terakhir akan tampil di sini."
      />
    );
  }
  return (
    <KeadaanKosong
      judul="Tidak ada peringatan"
      keterangan="Semua stok masih di atas batas minimum. Peringatan baru akan muncul di sini tanpa perlu memuat ulang."
    />
  );
}

function DaftarPeringatan(props: { status: StatusPeringatan; cabangId: string; disorot: ReadonlySet<number> }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = useDaftarPeringatan({
    status: props.status,
    cabangId: props.cabangId ? Number(props.cabangId) : undefined,
    halaman,
    per: PER_HALAMAN,
  });
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat peringatan..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0) return <KosongPeringatan status={props.status} />;
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-busy={daftar.isPlaceholderData}
        className={cn("grid gap-3 md:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}
      >
        {data.map((p) => (
          <li key={p.id}>
            <KartuPeringatan p={p} disorot={props.disorot.has(p.id)} />
          </li>
        ))}
      </ul>
      <Navigasi halaman={halaman} total={daftar.data.meta?.total ?? 0} pindah={setHalaman} />
    </div>
  );
}

/** Admin hanya melihat cabangnya (dibatasi server); owner bisa menyaring cabang dan membuka pengaturan batas. */
export function LayarPeringatan({ peran }: { peran: Peran }) {
  useSegarkanPeringatanRealtime();
  const disorot = useSorotanPeringatanBaru();
  const [tab, setTab] = useState<StatusPeringatan>("aktif");
  const [cabangId, setCabangId] = useState("");
  const sudahOwner = peran === "owner";

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Peringatan stok"
        keterangan="Muncul saat stok sama dengan atau di bawah batas minimum, dan tertutup sendiri saat stok kembali naik."
        aksi={
          sudahOwner ? (
            <Link href="/peringatan/batas" className={buttonVariants({ variant: "outline", className: "h-11" })}>
              Atur batas minimum
            </Link>
          ) : null
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v === "ditutup" ? "ditutup" : "aktif")}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <TabsList>
            <TabsTrigger value="aktif" className="flex-none px-3">
              Aktif
            </TabsTrigger>
            <TabsTrigger value="ditutup" className="flex-none px-3">
              Riwayat
            </TabsTrigger>
          </TabsList>
          {sudahOwner ? <SaringanCabang cabangId={cabangId} ubah={setCabangId} /> : null}
        </div>
        <TabsContent value="aktif" className="pt-2">
          <DaftarPeringatan key={`aktif-${cabangId}`} status="aktif" cabangId={cabangId} disorot={disorot} />
        </TabsContent>
        <TabsContent value="ditutup" className="pt-2">
          <DaftarPeringatan key={`ditutup-${cabangId}`} status="ditutup" cabangId={cabangId} disorot={disorot} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
