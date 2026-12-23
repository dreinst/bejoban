"use client";

import { ArrowRightIcon, ClipboardListIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { Peran } from "@/features/auth/peran";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { PilihSaringan, type Pilihan } from "@/features/produk/komponen/saringan-produk";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { angka } from "@/lib/format";
import { useBuatOpname, useDaftarOpname, useOpnameTerbuka, useSegarkanOpnameRealtime } from "../hooks";
import { LABEL_STATUS } from "../label";
import type { OpnameRingkasDto, StatusOpname } from "../tipe";
import { KartuOpname, TabelOpname } from "./daftar-opname";

const PER_HALAMAN = 20;

export type PilihanCabang = { id: number; nama: string };
type Saringan = { status: StatusOpname | null; cabangId: number | null };
const SARINGAN_AWAL: Saringan = { status: null, cabangId: null };

const PILIHAN_STATUS: Pilihan<StatusOpname>[] = [
  { value: null, label: "Semua status" },
  { value: "DRAFT", label: LABEL_STATUS.DRAFT },
  { value: "SUBMITTED", label: LABEL_STATUS.SUBMITTED },
  { value: "FINALIZED", label: LABEL_STATUS.FINALIZED },
];

function pilihanCabang(cabang: PilihanCabang[]): Pilihan<number>[] {
  return [{ value: null, label: "Semua cabang" }, ...cabang.map((c) => ({ value: c.id, label: c.nama }))];
}

/** Opname terbuka disorot oranye muda: admin harus menyelesaikannya dulu sebelum boleh membuat yang baru. */
function KotakOpnameTerbuka({ o }: { o: OpnameRingkasDto }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-accent-line bg-accent-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <ClipboardListIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-fg" />
        <div className="flex flex-col gap-0.5">
          <h2 className="text-style-body-m-strong">
            {o.nomor} masih {o.status === "DRAFT" ? "berupa draf" : "menunggu owner"}
          </h2>
          <p className="text-style-body-s text-fg-muted">
            {angka(o.jumlahBaris)} produk · {angka(o.jumlahBerselisih)} berselisih. Satu cabang hanya boleh punya satu
            opname terbuka, jadi selesaikan dulu sebelum membuat yang baru.
          </p>
        </div>
      </div>
      <Link href={`/opname/${o.id}`} className={buttonVariants({ className: "h-11 shrink-0" })}>
        Lanjutkan
        <ArrowRightIcon aria-hidden />
      </Link>
    </section>
  );
}

function TombolOpnameBaru() {
  const router = useRouter();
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
    <Button className="h-11" disabled={buat.isPending} onClick={buatBaru}>
      <PlusIcon aria-hidden />
      {buat.isPending ? "Membuat..." : "Opname baru"}
    </Button>
  );
}

function BarisSaringan(props: { saringan: Saringan; ubah: (s: Partial<Saringan>) => void; cabang: PilihanCabang[] | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 md:flex">
      <PilihSaringan
        label="Status"
        nilai={props.saringan.status}
        pilihan={PILIHAN_STATUS}
        ganti={(status) => props.ubah({ status })}
        className="md:w-48"
      />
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
  );
}

/** `cabang` hanya dipakai owner untuk saringan; admin selalu melihat cabangnya sendiri. */
export function LayarOpname({ peran, cabang }: { peran: Peran; cabang: PilihanCabang[] }): React.JSX.Element {
  useSegarkanOpnameRealtime();
  const [saringan, setSaringan] = useState<Saringan>(SARINGAN_AWAL);
  const [halaman, setHalaman] = useState(1);
  const sudahAdmin = peran === "admin";
  const terbuka = useOpnameTerbuka(sudahAdmin);
  const daftar = useDaftarOpname({
    status: saringan.status ?? undefined,
    cabangId: saringan.cabangId ?? undefined,
    halaman,
    per: PER_HALAMAN,
  });
  const adaSaringan = saringan.status !== null || saringan.cabangId !== null;
  const bisaBuatBaru = sudahAdmin && !terbuka.isPending && terbuka.terbuka === null;

  const ubahSaringan = (s: Partial<Saringan>) => {
    setSaringan((lama) => ({ ...lama, ...s }));
    setHalaman(1);
  };

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Stok opname"
        keterangan="Admin menghitung stok fisik dan mencatat alasan selisih. Stok sistem baru dikoreksi saat owner memfinalisasi."
        aksi={bisaBuatBaru ? <TombolOpnameBaru /> : null}
      />
      {terbuka.terbuka ? <KotakOpnameTerbuka o={terbuka.terbuka} /> : null}
      <BarisSaringan saringan={saringan} ubah={ubahSaringan} cabang={peran === "owner" ? cabang : null} />
      <IsiDaftar daftar={daftar} adaSaringan={adaSaringan} sudahAdmin={sudahAdmin} />
      <NavigasiHalaman halaman={halaman} total={daftar.data?.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
    </main>
  );
}

function IsiDaftar(props: { daftar: ReturnType<typeof useDaftarOpname>; adaSaringan: boolean; sudahAdmin: boolean }) {
  const { daftar } = props;
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat opname..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0 && props.adaSaringan) {
    return <KeadaanKosong judul="Opname tidak ditemukan" keterangan="Coba status atau cabang lain." />;
  }
  if (data.length === 0) {
    const keterangan = props.sudahAdmin
      ? "Mulai hitung stok fisik cabang lewat tombol Opname baru."
      : "Opname yang dibuat admin cabang akan tampil di sini, terbaru di atas.";
    return <KeadaanKosong judul="Belum ada opname" keterangan={keterangan} />;
  }
  return (
    <div aria-busy={daftar.isPlaceholderData} className={daftar.isPlaceholderData ? "opacity-60" : undefined}>
      <TabelOpname data={data} />
      <KartuOpname data={data} />
    </div>
  );
}
