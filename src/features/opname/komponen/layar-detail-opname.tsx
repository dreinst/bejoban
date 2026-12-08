"use client";

import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { formatWaktuWIB } from "@/lib/waktu";
import { useDetailOpname, useSegarkanOpnameRealtime } from "../hooks";
import { LABEL_STATUS, VARIAN_STATUS } from "../label";
import type { OpnameDetailDto } from "../tipe";
import { AksiOwner } from "./aksi-owner";
import { FormDraf } from "./form-draf";
import { DaftarBatchBerubah, RingkasanOpname } from "./ringkasan-opname";
import { TabelBaris } from "./tabel-baris";

function teksRiwayat(o: OpnameDetailDto): string {
  const bagian = [`Dibuat ${o.penginput.username} · ${formatWaktuWIB(o.tanggal)}`];
  if (o.submittedAt) bagian.push(`dikirim ${formatWaktuWIB(o.submittedAt)}`);
  if (o.finalizedAt) bagian.push(`final ${formatWaktuWIB(o.finalizedAt)} oleh ${o.finalisator?.username ?? "-"}`);
  return bagian.join(" · ");
}

function CatatanOwner({ catatan }: { catatan: string | null }) {
  if (!catatan) return null;
  return (
    <Alert>
      <AlertTitle>Dikembalikan owner</AlertTitle>
      <AlertDescription className="whitespace-pre-line">{catatan}</AlertDescription>
    </Alert>
  );
}

function IsiDraf({ o, sudahOwner }: { o: OpnameDetailDto; sudahOwner: boolean }) {
  if (sudahOwner) {
    return (
      <>
        <p className="text-style-body-s text-fg-muted">Admin cabang masih menghitung. Opname bisa diputuskan setelah dikirim.</p>
        <TabelBaris baris={o.baris} sudahFinal={false} />
      </>
    );
  }
  return (
    <>
      <CatatanOwner catatan={o.catatanOwner} />
      <FormDraf opname={o} />
    </>
  );
}

function IsiTerkirim({ o, sudahOwner }: { o: OpnameDetailDto; sudahOwner: boolean }) {
  return (
    <>
      <RingkasanOpname r={o.ringkasan} />
      <TabelBaris baris={o.baris} sudahFinal={false} />
      {sudahOwner ? (
        <AksiOwner opname={o} />
      ) : (
        <p className="text-style-body-m text-fg-muted">Menunggu owner memfinalisasi atau mengembalikan opname ini.</p>
      )}
    </>
  );
}

function IsiFinal({ o }: { o: OpnameDetailDto }) {
  return (
    <>
      <RingkasanOpname r={o.ringkasan} />
      <TabelBaris baris={o.baris} sudahFinal />
      <DaftarBatchBerubah batch={o.batchBerubah} />
    </>
  );
}

function Isi({ o, sudahOwner }: { o: OpnameDetailDto; sudahOwner: boolean }) {
  if (o.status === "DRAFT") return <IsiDraf o={o} sudahOwner={sudahOwner} />;
  if (o.status === "SUBMITTED") return <IsiTerkirim o={o} sudahOwner={sudahOwner} />;
  return <IsiFinal o={o} />;
}

/** Satu halaman untuk ketiga status; isi dan aksinya mengikuti status dan peran. */
export function LayarDetailOpname({ id, peran }: { id: number; peran: Peran }) {
  useSegarkanOpnameRealtime();
  const detail = useDetailOpname(id);

  if (detail.isPending) {
    return (
      <main className="p-4 md:p-8">
        <KeadaanMemuat teks="Memuat opname..." />
      </main>
    );
  }
  if (detail.isError) {
    return (
      <main className="p-4 md:p-8">
        <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
      </main>
    );
  }

  const o = detail.data;
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul={o.nomor}
        keterangan={teksRiwayat(o)}
        aksi={
          <Link href="/opname" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Kembali
          </Link>
        }
      />
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="gelap">{o.cabang.nama}</Badge>
        <Badge variant={VARIAN_STATUS[o.status]}>{LABEL_STATUS[o.status]}</Badge>
      </div>
      <Isi o={o} sudahOwner={peran === "owner"} />
    </main>
  );
}
