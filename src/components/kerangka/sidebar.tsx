"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { cn } from "@/lib/cn";
import type { ItemMenu } from "@/features/auth/peran";
import { PemberitahuanHarga } from "@/features/harga/komponen/pemberitahuan-harga";
import { LoncengPeringatan, PemberitahuanPeringatan } from "@/features/peringatan/komponen/lonceng-peringatan";
import { IndikatorKoneksi } from "./indikator-koneksi";

type Props = {
  menu: ItemMenu[];
  nama: string;
  keterangan: string;
  jumlahPengajuan: number;
  keluar: () => Promise<void>;
};

/** `ringkas` untuk bilah atas HP yang hanya setinggi 56 px: teks kecil di bawah logo disembunyikan. */
function Logo({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <Link href="/" className="flex flex-col gap-1.5 rounded-md" aria-label="BejoStock">
      <span className="font-display text-[22px] font-extrabold leading-7 text-paper">BejoStock</span>
      <span aria-hidden className="h-[3px] w-8 rounded-full bg-accent" />
      <span className={cn("text-[10px] font-bold uppercase leading-3 tracking-wide text-gray-400", ringkas && "hidden")}>
        Bejo Ban · Kasir dan stok
      </span>
    </Link>
  );
}

function DaftarMenu({ menu, jumlahPengajuan, saatPilih }: Pick<Props, "menu" | "jumlahPengajuan"> & { saatPilih?: () => void }) {
  const jalur = usePathname();
  return (
    <nav aria-label="Menu utama">
      <ul className="flex flex-col gap-1">
        {menu.map((m) => {
          const aktif = jalur === m.jalur || jalur.startsWith(`${m.jalur}/`);
          return (
            <li key={m.jalur}>
              <Link
                href={m.jalur}
                onClick={saatPilih}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg border-l-[3px] px-3 text-[14px] leading-5 transition-colors",
                  aktif
                    ? "border-accent bg-white/10 font-bold text-paper"
                    : "border-transparent text-gray-300 hover:bg-white/5 hover:text-paper",
                )}
              >
                <Ikon nama={m.ikon} />
                <span className="flex-1">{m.label}</span>
                {m.lencana === "pengajuan" && jumlahPengajuan > 0 ? (
                  <span
                    className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent"
                    aria-label={`${jumlahPengajuan} pengajuan menunggu`}
                  >
                    {jumlahPengajuan}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MenuPengguna({ nama, keterangan, keluar }: Pick<Props, "nama" | "keterangan" | "keluar">) {
  const [buka, setBuka] = useState(false);
  return (
    <div className="relative border-t border-white/10 px-4 py-3">
      {buka ? (
        <div className="absolute inset-x-3 bottom-full mb-2 flex flex-col gap-1 rounded-lg bg-gray-850 p-1 shadow-melayang">
          <Link
            href="/akun"
            onClick={() => setBuka(false)}
            className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-[14px] text-paper hover:bg-gray-800"
          >
            <Ikon nama="pengaturan" />
            Akun saya dan ganti sandi
          </Link>
          <form action={keluar}>
            <button
              type="submit"
              className="flex h-10 w-full items-center gap-2 rounded-md px-3 text-[14px] text-paper hover:bg-gray-800"
            >
              <Ikon nama="keluar" />
              Keluar
            </button>
          </form>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-expanded={buka}
        className="flex w-full items-center gap-3 rounded-lg p-1 text-left hover:bg-white/5"
      >
        <span className="grid size-8 place-items-center rounded-full bg-gray-800 text-[13px] font-bold text-paper">
          {nama.charAt(0)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[14px] font-medium leading-5 text-paper">{nama}</span>
          <span className="truncate text-[12px] leading-4 text-gray-400">{keterangan}</span>
        </span>
        <Ikon nama="panah-bawah" className={cn("size-4 text-gray-400 transition-transform", buka && "rotate-180")} />
      </button>
    </div>
  );
}

/** Sidebar desktop (lebar 240 px) dan bilah atas plus laci menu untuk HP. */
export function Sidebar(props: Props) {
  const [laci, setLaci] = useState(false);
  const tombolMenu = useRef<HTMLButtonElement>(null);
  const jalur = usePathname();
  const [jalurTerakhir, setJalurTerakhir] = useState(jalur);
  if (jalur !== jalurTerakhir) {
    setJalurTerakhir(jalur);
    setLaci(false);
  }

  useEffect(() => {
    if (!laci) return;
    const tombol = tombolMenu.current;
    const tutup = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLaci(false);
    };
    document.addEventListener("keydown", tutup);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tutup);
      document.body.style.overflow = "";
      tombol?.focus();
    };
  }, [laci]);

  return (
    <>
      <PemberitahuanPeringatan />
      {/* Menu dengan lencana pengajuan hanya dimiliki owner, yang menyetujui harga. */}
      <PemberitahuanHarga penyetuju={props.menu.some((m) => m.lencana === "pengajuan")} />
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-sidebar lg:flex">
        <div className="flex items-start justify-between gap-2 pb-6 pl-5 pr-3 pt-6">
          <Logo />
          <LoncengPeringatan className="-mt-2" />
        </div>
        <div className="flex-1 overflow-y-auto px-3">
          <DaftarMenu menu={props.menu} jumlahPengajuan={props.jumlahPengajuan} />
        </div>
        <div className="px-5 pb-3">
          <IndikatorKoneksi gelap />
        </div>
        <MenuPengguna nama={props.nama} keterangan={props.keterangan} keluar={props.keluar} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-sidebar px-4 lg:hidden">
        <Logo ringkas />
        <div className="flex items-center gap-1">
          <LoncengPeringatan />
          <button
            ref={tombolMenu}
            type="button"
            onClick={() => setLaci(true)}
            aria-label="Buka menu"
            aria-expanded={laci}
            className="grid size-11 place-items-center rounded-lg text-paper hover:bg-white/10"
          >
            <Ikon nama="menu" className="size-6" />
          </button>
        </div>
      </header>

      {laci ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-backdrop" onClick={() => setLaci(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-sidebar shadow-dialog">
            <div className="flex items-start justify-between px-5 pb-6 pt-5">
              <Logo />
              <button
                type="button"
                onClick={() => setLaci(false)}
                aria-label="Tutup menu"
                autoFocus
                className="grid size-11 place-items-center rounded-lg text-paper hover:bg-white/10"
              >
                <Ikon nama="tutup" className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3">
              <DaftarMenu menu={props.menu} jumlahPengajuan={props.jumlahPengajuan} saatPilih={() => setLaci(false)} />
            </div>
            <div className="px-5 pb-3">
              <IndikatorKoneksi gelap />
            </div>
            <MenuPengguna nama={props.nama} keterangan={props.keterangan} keluar={props.keluar} />
          </div>
        </div>
      ) : null}
    </>
  );
}
