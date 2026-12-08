"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import type { Peran } from "@/features/auth/peran";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import { useBuatOpname, useDaftarOpname, useOpnameTerbuka, useSegarkanOpnameRealtime } from "../hooks";
import { LABEL_STATUS, VARIAN_STATUS } from "../label";
import type { OpnameRingkasDto, StatusOpname } from "../tipe";

const PER_HALAMAN = 30;
const PILIHAN_STATUS: StatusOpname[] = ["DRAFT", "SUBMITTED", "FINALIZED"];

function KartuOpname({ o }: { o: OpnameRingkasDto }) {
  return (
    <Link
      href={`/opname/${o.id}`}
      className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 outline-none transition-colors hover:bg-hover focus-visible:ring-[3px] focus-visible:ring-focus-ring"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-style-body-m-strong">{o.nomor}</h2>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="gelap">{o.cabang.nama}</Badge>
          <Badge variant={VARIAN_STATUS[o.status]}>{LABEL_STATUS[o.status]}</Badge>
        </div>
      </div>
      <p className="text-style-body-s text-fg-muted">
        {o.jumlahBaris} produk · <span className={cn(o.jumlahBerselisih > 0 && "text-fg")}>{o.jumlahBerselisih} berselisih</span>
      </p>
      <p className="text-style-caption text-fg-muted">{formatWaktuWIB(o.tanggal)}</p>
    </Link>
  );
}

function bacaStatus(nilai: string): StatusOpname | undefined {
  return PILIHAN_STATUS.find((s) => s === nilai);
}

function DaftarOpname({ status }: { status: StatusOpname | undefined }) {
  const [halaman, setHalaman] = useState(1);
  const daftar = useDaftarOpname({ status, halaman, per: PER_HALAMAN });
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat opname..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0) {
    return (
      <KeadaanKosong
        judul="Belum ada opname"
        keterangan="Opname yang dibuat admin cabang akan tampil di sini, terbaru di atas."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-busy={daftar.isPlaceholderData}
        className={cn("grid gap-3 md:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}
      >
        {data.map((o) => (
          <li key={o.id}>
            <KartuOpname o={o} />
          </li>
        ))}
      </ul>
      <NavigasiHalaman halaman={halaman} total={daftar.data.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
    </div>
  );
}

/** Admin: buat opname baru, atau lanjutkan yang masih terbuka (hanya satu per cabang). */
function AksiAdmin() {
  const router = useRouter();
  const { terbuka, isPending } = useOpnameTerbuka();
  const buat = useBuatOpname();

  const buatBaru = async () => {
    try {
      const hasil = await buat.mutateAsync();
      router.push(`/opname/${hasil.id}`);
    } catch (e) {
      toast.add({ title: "Opname gagal dibuat", description: pesanGalat(e), type: "error" });
      const idTerbuka = e instanceof GalatKlien ? e.detail?.opnameId : undefined;
      if (idTerbuka) router.push(`/opname/${idTerbuka}`);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {terbuka ? (
        <Link href={`/opname/${terbuka.id}`} className={buttonVariants({ variant: "outline", className: "h-11" })}>
          Lanjutkan {terbuka.nomor}
        </Link>
      ) : null}
      <Button className="h-11" disabled={isPending || terbuka !== null || buat.isPending} onClick={buatBaru}>
        Opname baru
      </Button>
    </div>
  );
}

export function LayarOpname({ peran }: { peran: Peran }) {
  useSegarkanOpnameRealtime();
  const [status, setStatus] = useState<StatusOpname | undefined>(undefined);
  const sudahAdmin = peran === "admin";

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Stok opname"
        keterangan="Admin menghitung stok fisik dan mencatat alasan selisih. Stok sistem baru dikoreksi saat owner memfinalisasi."
        aksi={sudahAdmin ? <AksiAdmin /> : null}
      />
      <div className="flex flex-col gap-1.5 self-start">
        <label htmlFor="saring-status" className="text-style-body-s font-bold">
          Status
        </label>
        <NativeSelect
          id="saring-status"
          size="lg"
          value={status ?? ""}
          onChange={(e) => setStatus(bacaStatus(e.target.value))}
        >
          <NativeSelectOption value="">Semua status</NativeSelectOption>
          {PILIHAN_STATUS.map((s) => (
            <NativeSelectOption key={s} value={s}>
              {LABEL_STATUS[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <DaftarOpname key={status ?? "semua"} status={status} />
    </main>
  );
}
