import { ChevronRight, Tag, UsersRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { Badge } from "@/components/ui/badge";
import { Dijaga } from "@/features/auth/dijaga";
import { BenderaFinis, GarisDiagonal } from "@/features/auth/hiasan-masuk/pola";
import { cn } from "@/lib/utils";

// Menu "Pengaturan" owner di Figma: pengguna, kategori, batas stok minimum, impor data historis.
// Isi tiap area dikerjakan pemiliknya; halaman ini hanya pintu masuknya.

type ItemPengaturan = {
  judul: string;
  keterangan: string;
  ikon: ReactNode;
  /** Kosong bila halamannya belum ada. */
  jalur?: string;
};

type KelompokPengaturan = { kode: string; judul: string; item: ItemPengaturan[] };

const KELAS_IKON = "size-5";

const KELOMPOK: KelompokPengaturan[] = [
  {
    kode: "master",
    judul: "Data master",
    item: [
      {
        judul: "Produk dan satuan",
        keterangan: "Tambah produk, harga acuan, dan konversi lusin atau karton.",
        ikon: <Ikon nama="stok" className={KELAS_IKON} />,
        jalur: "/produk",
      },
      {
        judul: "Kategori",
        keterangan: "Kelompokkan produk; kategori jasa tidak memakai stok.",
        ikon: <Tag aria-hidden className={KELAS_IKON} />,
        jalur: "/kategori",
      },
      {
        judul: "Batas stok minimum",
        keterangan: "Atur kapan peringatan stok muncul, per produk dan cabang.",
        ikon: <Ikon nama="peringatan" className={KELAS_IKON} />,
        jalur: "/peringatan/batas",
      },
    ],
  },
  {
    kode: "akun",
    judul: "Akun",
    item: [
      {
        judul: "Pengguna",
        keterangan: "Buat akun admin cabang, ganti sandi, dan nonaktifkan akun. Sementara ini akun dibuat lewat seed.",
        ikon: <UsersRound aria-hidden className={KELAS_IKON} />,
      },
    ],
  },
  {
    kode: "pemantauan",
    judul: "Data dan pemantauan",
    item: [
      {
        judul: "Laporan dan impor data",
        keterangan: "Rekap harian dan bulanan, serta impor data lama dari Kasir Pintar.",
        ikon: <Ikon nama="laporan" className={KELAS_IKON} />,
        jalur: "/laporan",
      },
      {
        judul: "Log aktivitas",
        keterangan: "Pantau apa saja yang dikerjakan admin di kedua cabang.",
        ikon: <Ikon nama="log" className={KELAS_IKON} />,
        jalur: "/log",
      },
    ],
  },
];

type ItemBerkelompok = { item: ItemPengaturan; kelompok: string };

const SEMUA_ITEM: ItemBerkelompok[] = KELOMPOK.flatMap((kelompok) =>
  kelompok.item.map((item) => ({ item, kelompok: kelompok.judul })),
);

function KepalaPengaturan() {
  return (
    <header className="relative overflow-hidden rounded-xl bg-sidebar px-5 pb-6 pt-9 text-paper md:px-8 md:pb-8 md:pt-11">
      <GarisDiagonal className="text-white/[0.08] [mask-image:linear-gradient(90deg,transparent,black)]" />
      <BenderaFinis className="absolute inset-x-0 top-0" />
      <div className="relative flex flex-col gap-2">
        <h1 className="text-style-h1 md:text-style-display">Pengaturan</h1>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
        <p className="text-style-body-m text-gray-300">Data master, akun, dan pemantauan toko. Hanya untuk owner.</p>
      </div>
    </header>
  );
}

function IsiKartu({ isi, bisaDibuka }: { isi: ItemBerkelompok; bisaDibuka: boolean }) {
  return (
    <>
      <span className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-11 place-items-center rounded-lg transition-colors",
            bisaDibuka
              ? "bg-accent-subtle text-accent-fg group-hover:bg-accent group-hover:text-on-accent"
              : "bg-surface-subtle text-fg-muted",
          )}
        >
          {isi.item.ikon}
        </span>
        <span className="text-[12px] font-bold uppercase leading-4 tracking-wide text-fg-muted">{isi.kelompok}</span>
      </span>
      <span className="flex flex-1 flex-col gap-1">
        <span className="text-style-h3">{isi.item.judul}</span>
        <span className="text-style-body-s text-fg-muted">{isi.item.keterangan}</span>
      </span>
      {bisaDibuka ? (
        <span className="flex items-center gap-1 text-style-label-tombol text-accent-fg">
          Buka
          <ChevronRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
        </span>
      ) : (
        <Badge variant="secondary" className="w-fit">
          Segera hadir
        </Badge>
      )}
    </>
  );
}

const KELAS_KARTU = "flex h-full flex-col gap-4 rounded-lg border border-border-default bg-surface p-5 shadow-kartu";

function KartuPengaturan({ isi }: { isi: ItemBerkelompok }) {
  if (!isi.item.jalur) {
    return (
      <div className={cn(KELAS_KARTU, "border-dashed bg-surface-subtle/60 shadow-none")}>
        <IsiKartu isi={isi} bisaDibuka={false} />
      </div>
    );
  }
  return (
    <Link
      href={isi.item.jalur}
      className={cn(
        KELAS_KARTU,
        // Hover: garis tepi abu muda yang dipertebal, bayangan melayang, dan ikon berubah oranye penuh.
        "group outline-none transition-shadow hover:border-gray-300 hover:shadow-melayang hover:ring-1 hover:ring-gray-300 focus-visible:border-border-focus focus-visible:ring-[3px] focus-visible:ring-focus-ring",
      )}
    >
      <IsiKartu isi={isi} bisaDibuka />
    </Link>
  );
}

function Isi() {
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaPengaturan />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SEMUA_ITEM.map((isi) => (
          <li key={isi.item.judul}>
            <KartuPengaturan isi={isi} />
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function Halaman() {
  return (
    <Dijaga jalur="/pengaturan">
      <Isi />
    </Dijaga>
  );
}
