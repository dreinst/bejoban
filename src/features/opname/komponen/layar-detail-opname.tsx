"use client";

import { ClockIcon, EyeIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanMemuat } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { useDetailOpname, useSegarkanOpnameRealtime } from "../hooks";
import type { OpnameDetailDto } from "../tipe";
import { AksiOwner } from "./aksi-owner";
import { FormDraf } from "./form-draf";
import { CatatanOwner, KepalaDetailOpname } from "./kepala-opname";
import { DaftarBatchBerubah, RingkasanOpname } from "./ringkasan-opname";
import { TabelBaris } from "./tabel-baris";

function Keterangan({ judul, isi, menunggu }: { judul: string; isi: string; menunggu: boolean }) {
  const Ikon = menunggu ? ClockIcon : EyeIcon;
  return (
    <Alert>
      <Ikon aria-hidden />
      <AlertTitle>{judul}</AlertTitle>
      <AlertDescription>{isi}</AlertDescription>
    </Alert>
  );
}

function IsiDraf({ o, sudahOwner }: { o: OpnameDetailDto; sudahOwner: boolean }) {
  if (sudahOwner) {
    return (
      <>
        <Keterangan
          judul="Admin cabang masih menghitung"
          isi="Opname bisa diputuskan setelah dikirim admin."
          menunggu={false}
        />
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
      {sudahOwner ? null : (
        <Keterangan
          judul="Menunggu owner"
          isi="Owner akan memfinalisasi atau mengembalikan opname ini. Stok sistem belum berubah."
          menunggu
        />
      )}
      <RingkasanOpname r={o.ringkasan} />
      <TabelBaris baris={o.baris} sudahFinal={false} />
      {sudahOwner ? <AksiOwner opname={o} /> : null}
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
export function LayarDetailOpname({ id, peran }: { id: number; peran: Peran }): React.JSX.Element {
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
      <KepalaDetailOpname o={o} />
      <Isi o={o} sudahOwner={peran === "owner"} />
    </main>
  );
}
