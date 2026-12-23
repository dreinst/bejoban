import { redirect } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { FormMasuk } from "@/features/auth/form-masuk";
import { PapanPit } from "@/features/auth/hiasan-masuk/papan-pit";
import { BenderaFinis, GarisDiagonal, PolaChevron } from "@/features/auth/hiasan-masuk/pola";
import { RodaBan } from "@/features/auth/hiasan-masuk/roda-ban";
import { tujuanSesudahMasuk } from "@/features/auth/peran";
import { ambilSesi } from "@/features/auth/sesi";

// Empat drop-shadow 1 px membentuk garis tepi yang mengikuti lubang tiket; yang terakhir bayangan lembut.
const WARNA_GARIS_TIKET = "var(--color-border-default)";
const GAYA_GARIS_TIKET: CSSProperties = {
  filter: [
    `drop-shadow(1px 0 0 ${WARNA_GARIS_TIKET})`,
    `drop-shadow(-1px 0 0 ${WARNA_GARIS_TIKET})`,
    `drop-shadow(0 1px 0 ${WARNA_GARIS_TIKET})`,
    `drop-shadow(0 -1px 0 ${WARNA_GARIS_TIKET})`,
    "drop-shadow(0 8px 12px color-mix(in srgb, var(--color-ink) 8%, transparent))",
  ].join(" "),
};

type Props = { searchParams: Promise<{ ke?: string; sesi?: string }> };

async function Isi({ searchParams }: Props) {
  const { ke, sesi } = await searchParams;
  const aktif = await ambilSesi();
  // Sudah masuk: langsung ke beranda peran (atau alamat tujuan yang boleh dibuka).
  if (aktif) redirect(tujuanSesudahMasuk(aktif, ke));
  return <FormMasuk ke={typeof ke === "string" ? ke : ""} sesiBerakhir={sesi === "berakhir"} />;
}

function Merek() {
  return (
    <div className="relative flex flex-col gap-1.5">
      <span className="font-display text-[22px] font-extrabold leading-7">BejoStock</span>
      <span aria-hidden className="h-[3px] w-8 rounded-full bg-accent" />
      <span className="text-[10px] font-bold uppercase leading-3 tracking-wide text-gray-400">
        Bejo Ban · Kasir dan stok
      </span>
    </div>
  );
}

function PanelMerek() {
  return (
    <section className="relative flex shrink-0 flex-col justify-between overflow-hidden bg-sidebar px-5 pb-12 pt-10 text-paper lg:flex-1 lg:px-16 lg:pb-14 lg:pt-24 xl:px-20">
      <GarisDiagonal className="text-white/[0.08] [mask-image:linear-gradient(180deg,black,transparent_90%)]" />
      <BenderaFinis className="absolute inset-x-0 top-0" />
      <RodaBan className="-bottom-20 -right-16 size-52 lg:-bottom-32 lg:-right-32 lg:size-[420px]" />
      <Merek />
      <div className="relative mt-5 flex flex-col gap-3 lg:mt-0 lg:pb-28">
        <p className="max-w-[260px] font-display text-[20px] font-extrabold leading-7 lg:max-w-none lg:text-[30px] lg:leading-[38px] lg:tracking-tight xl:text-[38px] xl:leading-[46px]">
          {/* Di laptop baris pertama dipaksa utuh supaya "di satu layar." jatuh sendiri di baris kedua. */}
          <span className="lg:block lg:whitespace-nowrap">Kasir dan stok dua cabang,</span>{" "}
          <span className="text-accent">di satu layar.</span>
        </p>
        <p className="hidden max-w-[440px] text-style-body-l text-gray-300 lg:block">
          Penjualan dan stok Toko Utama Batu serta Cabang Karanglo tercatat bersama, langsung terbarui setiap ada transaksi.
        </p>
        <PapanPit className="mt-12 hidden max-w-[440px] lg:grid" />
      </div>
      <p className="relative hidden text-[12px] text-gray-400 lg:block">Bejo Ban · ban, velg, oli, dan jasa</p>
    </section>
  );
}

export default function HalamanMasuk(props: Props) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <PanelMerek />
      {/* Area terang seperti lembar kertas yang ditumpuk di atas panel gelap: sudut bawah membulat (di laptop) dan bayangan lembut
          melunakkan batas gelap-terang tanpa ornamen tambahan. */}
      <main className="relative -mt-5 flex flex-1 items-start justify-center overflow-hidden rounded-t-3xl bg-page px-4 pb-8 pt-1 shadow-melayang lg:-ml-8 lg:mt-0 lg:w-[48%] lg:max-w-[680px] lg:flex-none lg:items-center lg:rounded-none lg:rounded-bl-[32px] lg:px-8 lg:py-8">
        {/* Seperti ornamen chevron di template lama: pita di bagian bawah, memudar ke atas. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[40%] [mask-image:linear-gradient(180deg,transparent,black_45%)]">
          <PolaChevron className="bg-fg/[0.06]" />
        </div>
        {/* Bingkai kartu "tiket pit"; isinya di FormMasuk. Garis tepi dan bayangan lewat drop-shadow supaya
            mengikuti bentuk tiket yang berlubang. */}
        <div
          className="relative mt-5 w-full max-w-[400px] duration-500 animate-in fade-in slide-in-from-bottom-3 motion-reduce:animate-none lg:mt-0"
          style={GAYA_GARIS_TIKET}
        >
          <Suspense fallback={<div className="h-96" aria-busy="true" />}>
            <Isi {...props} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
