"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useRingkasanPeringatan } from "@/features/peringatan/hooks";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import { useDaftarTinjauan, useRingkasanTinjauan, useSegarkanTinjauanRealtime, type FilterTinjauanKlien } from "../hooks";
import type { JenisTinjauan, StatusTinjauan } from "../tipe";
import { BarisTinjauan } from "./baris-tinjauan";
import { LABEL_JENIS, LABEL_STATUS_TINJAUAN } from "./label";

const PER_HALAMAN = 30;
const SEMUA_JENIS: JenisTinjauan[] = ["diskon", "void", "susulan", "transfer"];
const SEMUA_STATUS: StatusTinjauan[] = ["belum_ditinjau", "ditinjau", "ditandai"];

type Saringan = { jenis: string; status: string; cabangId: string; dari: string; sampai: string };
const SARINGAN_AWAL: Saringan = { jenis: "", status: "belum_ditinjau", cabangId: "", dari: "", sampai: "" };

function keFilter(s: Saringan, halaman: number): FilterTinjauanKlien {
  return {
    jenis: SEMUA_JENIS.find((j) => j === s.jenis),
    status: SEMUA_STATUS.find((st) => st === s.status),
    cabangId: s.cabangId ? Number(s.cabangId) : undefined,
    dari: s.dari || undefined,
    sampai: s.sampai || undefined,
    halaman,
    per: PER_HALAMAN,
  };
}

function PanelSaringan({ s, ubah }: { s: Saringan; ubah: (s: Saringan) => void }) {
  const ringkasan = useRingkasanTinjauan();
  const cabang = useRingkasanPeringatan();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <NativeSelect size="lg" aria-label="Status" value={s.status} onChange={(e) => ubah({ ...s, status: e.target.value })}>
        <NativeSelectOption value="">Semua status</NativeSelectOption>
        {SEMUA_STATUS.map((st) => (
          <NativeSelectOption key={st} value={st}>
            {LABEL_STATUS_TINJAUAN[st]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect size="lg" aria-label="Jenis" value={s.jenis} onChange={(e) => ubah({ ...s, jenis: e.target.value })}>
        <NativeSelectOption value="">Semua jenis</NativeSelectOption>
        {SEMUA_JENIS.map((j) => (
          <NativeSelectOption key={j} value={j}>
            {LABEL_JENIS[j]} ({ringkasan.data?.perJenis[j] ?? 0} belum)
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect size="lg" aria-label="Cabang" value={s.cabangId} onChange={(e) => ubah({ ...s, cabangId: e.target.value })}>
        <NativeSelectOption value="">Semua cabang</NativeSelectOption>
        {(cabang.data?.perCabang ?? []).map((c) => (
          <NativeSelectOption key={c.cabangId} value={String(c.cabangId)}>
            {c.nama}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Input type="date" aria-label="Dari tanggal" value={s.dari} onChange={(e) => ubah({ ...s, dari: e.target.value })} />
      <Input type="date" aria-label="Sampai tanggal" value={s.sampai} onChange={(e) => ubah({ ...s, sampai: e.target.value })} />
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
        Halaman {halaman} dari {jumlahHalaman}
      </span>
      <Button variant="outline" className="h-11" disabled={halaman >= jumlahHalaman} onClick={() => pindah(halaman + 1)}>
        Berikutnya
      </Button>
    </nav>
  );
}

function Daftar({ s }: { s: Saringan }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = useDaftarTinjauan(keFilter(s, halaman));
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat tinjauan..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;
  if (daftar.data.data.length === 0) {
    return (
      <KeadaanKosong
        judul={s.status === "belum_ditinjau" ? "Semua sudah ditinjau" : "Tidak ada tinjauan"}
        keterangan="Diskon, void, nota susulan, dan transfer dari kasir akan muncul di sini tanpa perlu memuat ulang."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-busy={daftar.isPlaceholderData} className={cn("grid gap-3 md:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}>
        {daftar.data.data.map((t) => (
          <li key={t.id}>
            <BarisTinjauan t={t} />
          </li>
        ))}
      </ul>
      <Navigasi halaman={halaman} total={daftar.data.meta?.total ?? 0} pindah={setHalaman} />
    </div>
  );
}

/** Antrean tinjauan owner. Pengecualian kasir tidak menahan admin; owner meninjau di sini setelahnya. */
export function LayarTinjauan() {
  useSegarkanTinjauanRealtime();
  const [saringan, setSaringan] = useState<Saringan>(SARINGAN_AWAL);
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Tinjauan transaksi"
        keterangan="Diskon, void, nota susulan, dan transfer yang perlu dilihat owner. Menandai tidak mengubah transaksi atau stok."
        aksi={
          <Link href="/harga" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Persetujuan harga
          </Link>
        }
      />
      <PanelSaringan s={saringan} ubah={setSaringan} />
      {/* key mengembalikan ke halaman 1 setiap saringan berubah */}
      <Daftar key={JSON.stringify(saringan)} s={saringan} />
    </main>
  );
}
