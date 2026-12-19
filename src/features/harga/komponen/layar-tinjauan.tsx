"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { useRingkasanPeringatan } from "@/features/peringatan/hooks";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { PilihSaringan, type Pilihan } from "@/features/produk/komponen/saringan-produk";
import { pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import { useDaftarTinjauan, useRingkasanTinjauan, useSegarkanTinjauanRealtime, type FilterTinjauanKlien } from "../hooks";
import type { JenisTinjauan, StatusTinjauan } from "../tipe";
import { BarisTinjauan } from "./baris-tinjauan";
import { LABEL_JENIS, LABEL_STATUS_TINJAUAN } from "./label";
import { PilihRentangTanggal } from "@/components/ui/pilih-tanggal";

const PER_HALAMAN = 30;
const SEMUA_JENIS: JenisTinjauan[] = ["diskon", "void", "susulan", "transfer"];
const SEMUA_STATUS: StatusTinjauan[] = ["belum_ditinjau", "ditinjau", "ditandai"];

type Saringan = {
  jenis: JenisTinjauan | null;
  status: StatusTinjauan | null;
  cabangId: number | null;
  dari: string;
  sampai: string;
};
const SARINGAN_AWAL: Saringan = { jenis: null, status: "belum_ditinjau", cabangId: null, dari: "", sampai: "" };

function keFilter(s: Saringan, halaman: number): FilterTinjauanKlien {
  return {
    jenis: s.jenis ?? undefined,
    status: s.status ?? undefined,
    cabangId: s.cabangId ?? undefined,
    dari: s.dari || undefined,
    sampai: s.sampai || undefined,
    halaman,
    per: PER_HALAMAN,
  };
}

const PILIHAN_STATUS: Pilihan<StatusTinjauan>[] = [
  { value: null, label: "Semua status" },
  ...SEMUA_STATUS.map((st) => ({ value: st, label: LABEL_STATUS_TINJAUAN[st] })),
];

function pilihanJenis(belumPerJenis: Record<JenisTinjauan, number> | undefined): Pilihan<JenisTinjauan>[] {
  const jenis = SEMUA_JENIS.map((j) => {
    const belum = belumPerJenis?.[j] ?? 0;
    return { value: j, label: belum > 0 ? `${LABEL_JENIS[j]} (${belum} belum)` : LABEL_JENIS[j] };
  });
  return [{ value: null, label: "Semua jenis" }, ...jenis];
}

function pilihanCabang(perCabang: { cabangId: number; nama: string }[]): Pilihan<number>[] {
  return [{ value: null, label: "Semua cabang" }, ...perCabang.map((c) => ({ value: c.cabangId, label: c.nama }))];
}

function PanelSaringan({ s, ubah }: { s: Saringan; ubah: (s: Partial<Saringan>) => void }) {
  const ringkasan = useRingkasanTinjauan();
  const cabang = useRingkasanPeringatan();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,12rem))_minmax(0,18rem)]">
      <PilihSaringan label="Status" nilai={s.status} pilihan={PILIHAN_STATUS} ganti={(status) => ubah({ status })} className="" />
      <PilihSaringan
        label="Jenis"
        nilai={s.jenis}
        pilihan={pilihanJenis(ringkasan.data?.perJenis)}
        ganti={(jenis) => ubah({ jenis })}
        className=""
      />
      <PilihSaringan
        label="Cabang"
        nilai={s.cabangId}
        pilihan={pilihanCabang(cabang.data?.perCabang ?? [])}
        ganti={(cabangId) => ubah({ cabangId })}
        className=""
      />
      <PilihRentangTanggal nilai={{ dari: s.dari, sampai: s.sampai }} ubah={(r) => ubah(r)} />
    </div>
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
      <NavigasiHalaman halaman={halaman} total={daftar.data.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
    </div>
  );
}

/** Antrean tinjauan owner. Pengecualian kasir tidak menahan admin; owner meninjau di sini setelahnya. */
export function LayarTinjauan() {
  useSegarkanTinjauanRealtime();
  const [saringan, setSaringan] = useState<Saringan>(SARINGAN_AWAL);
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-2">
        <Link
          href="/harga"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 h-11 self-start text-fg-muted md:h-9" })}
        >
          <ArrowLeftIcon aria-hidden />
          Persetujuan harga
        </Link>
        <KepalaHalaman
          judul="Tinjauan transaksi"
          keterangan="Diskon, void, nota susulan, dan transfer yang perlu dilihat owner. Menandai tidak mengubah transaksi atau stok."
        />
      </div>
      <PanelSaringan s={saringan} ubah={(baru) => setSaringan((lama) => ({ ...lama, ...baru }))} />
      {/* key mengembalikan ke halaman 1 setiap saringan berubah */}
      <Daftar key={JSON.stringify(saringan)} s={saringan} />
    </main>
  );
}
