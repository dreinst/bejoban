import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormMasuk } from "@/features/auth/form-masuk";
import { tujuanSesudahMasuk } from "@/features/auth/peran";
import { ambilSesi } from "@/features/auth/sesi";

type Props = { searchParams: Promise<{ ke?: string; sesi?: string }> };

// Ornamen chevron dari "Komponen / Ornamen" di Figma.
const POLA_CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='56'%3E%3Cpath d='M8 4l16 24L8 52h10l16-24L18 4z' fill='%23ffffff' fill-opacity='0.07'/%3E%3C/svg%3E\")";

async function Isi({ searchParams }: Props) {
  const { ke, sesi } = await searchParams;
  const aktif = await ambilSesi();
  // Sudah masuk: langsung ke beranda peran (atau alamat tujuan yang boleh dibuka).
  if (aktif) redirect(tujuanSesudahMasuk(aktif, ke));
  return <FormMasuk ke={typeof ke === "string" ? ke : ""} sesiBerakhir={sesi === "berakhir"} />;
}

export default function HalamanMasuk(props: Props) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section className="relative flex shrink-0 flex-col justify-between overflow-hidden bg-sidebar px-5 pb-6 pt-5 text-paper lg:w-[42%] lg:max-w-[560px] lg:px-14 lg:py-14">
        <div aria-hidden className="absolute inset-0 lg:top-[62%]" style={{ backgroundImage: POLA_CHEVRON }} />
        <div className="relative flex flex-col gap-1.5">
          <span className="font-display text-[22px] font-extrabold leading-7">BejoStock</span>
          <span aria-hidden className="h-[3px] w-8 rounded-full bg-accent" />
          <span className="text-[10px] font-bold uppercase leading-3 tracking-wide text-gray-400">
            Bejo Ban · Kasir dan stok
          </span>
        </div>
        <div className="relative mt-4 flex flex-col gap-3 lg:mt-0 lg:pb-24">
          <p className="font-display text-[18px] font-extrabold leading-6 lg:text-[36px] lg:leading-[44px]">
            Kasir dan stok dua cabang, satu layar.
          </p>
          <p className="hidden text-style-body-l text-gray-300 lg:block">
            Toko Utama Batu dan Cabang Karanglo melihat stok yang sama, langsung saat ada transaksi.
          </p>
        </div>
        <p className="relative hidden text-[12px] text-gray-400 lg:block">Bejo Ban · ban, velg, oli, dan jasa</p>
      </section>

      <main className="flex flex-1 items-start justify-center bg-page px-4 py-6 lg:items-center lg:px-8">
        <div className="w-full max-w-[400px] lg:rounded-lg lg:border lg:border-border-default lg:bg-surface lg:p-8 lg:shadow-kartu">
          <Suspense fallback={<div className="h-96" aria-busy="true" />}>
            <Isi {...props} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
