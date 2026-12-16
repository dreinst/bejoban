"use client";

import {
  BellRingIcon,
  CheckIcon,
  HistoryIcon,
  LayersIcon,
  PackageXIcon,
  SearchIcon,
  SettingsIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Peran } from "@/features/auth/peran";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { cn } from "@/lib/utils";
import {
  useDaftarPeringatan,
  useRingkasanPeringatan,
  useSegarkanPeringatanRealtime,
  useSorotanPeringatanBaru,
} from "../hooks";
import type { FilterPeringatan, RingkasanPeringatanDto, StatusPeringatan, TingkatPeringatan } from "../tipe";
import { KartuPeringatan } from "./kartu-peringatan";

const PER_HALAMAN = 30;

/*
 * Latar bawaan TabsList (bg-muted) sama dengan latar halaman, sehingga tab tidak terlihat seperti tab.
 * Di sini daftar tab diberi permukaan putih dan tab aktif abu-abu. Teks tetap gelap saat aktif maupun hover,
 * supaya tidak ada kombinasi teks dan latar yang sama-sama gelap.
 */
const KELAS_DAFTAR_TAB = "w-full border border-border-default bg-surface group-data-horizontal/tabs:h-11 sm:w-fit";
const KELAS_TAB =
  "h-full flex-1 rounded-4xl px-4 text-fg-muted hover:bg-hover hover:text-fg data-active:bg-selected data-active:font-semibold data-active:text-fg sm:flex-none dark:data-active:border-transparent dark:data-active:bg-selected";
const KELAS_ANGKA_TAB =
  "grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-style-caption-strong leading-none tracking-normal text-on-accent";

type PilihanTingkat = TingkatPeringatan | "";
type JumlahTingkat = Record<"semua" | TingkatPeringatan, number>;

const PILIHAN_TINGKAT: { nilai: PilihanTingkat; label: string; Ikon: LucideIcon; warnaIkon: string }[] = [
  { nilai: "", label: "Semua", Ikon: LayersIcon, warnaIkon: "bg-surface-subtle text-fg" },
  { nilai: "habis", label: "Habis", Ikon: PackageXIcon, warnaIkon: "bg-error-bg text-error-fg" },
  { nilai: "menipis", label: "Menipis", Ikon: TriangleAlertIcon, warnaIkon: "bg-warning-bg text-warning-fg" },
];

/** Jumlah per tingkat untuk cabang yang sedang disaring, atau semua cabang bila tidak disaring. */
function hitungJumlahTingkat(ringkasan: RingkasanPeringatanDto | undefined, cabangId: string): JumlahTingkat {
  if (!ringkasan) return { semua: 0, habis: 0, menipis: 0 };
  const cabang = ringkasan.perCabang.find((c) => String(c.cabangId) === cabangId);
  const semua = cabang ? cabang.jumlah : ringkasan.totalAktif;
  const habis = cabang ? cabang.habis : ringkasan.totalHabis;
  return { semua, habis, menipis: semua - habis };
}

function PilihTingkat(props: { nilai: PilihanTingkat; jumlah: JumlahTingkat; ubah: (v: PilihanTingkat) => void }) {
  return (
    <div role="group" aria-label="Saring menurut tingkat" className="grid grid-cols-3 gap-2 lg:w-[22rem] lg:shrink-0">
      {PILIHAN_TINGKAT.map((pilihan) => {
        const sudahDipilih = props.nilai === pilihan.nilai;
        return (
          <button
            key={pilihan.label}
            type="button"
            aria-pressed={sudahDipilih}
            onClick={() => props.ubah(pilihan.nilai)}
            className={cn(
              "relative flex min-h-11 cursor-pointer flex-col items-start gap-1.5 rounded-lg border bg-surface px-3 py-2 text-left transition outline-none focus-visible:ring-[3px] focus-visible:ring-focus-ring",
              sudahDipilih
                ? "border-fg-label ring-1 ring-fg-label"
                : "border-border-default hover:-translate-y-0.5 hover:border-border-input hover:shadow-md active:translate-y-0",
            )}
          >
            {sudahDipilih ? (
              <span
                aria-hidden
                className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-fg-label text-fg-inverse"
              >
                <CheckIcon className="size-3" />
              </span>
            ) : null}
            <span className="flex items-center gap-2">
              <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full", pilihan.warnaIkon)}>
                <pilihan.Ikon className="size-4" />
              </span>
              <span className="text-style-angka-total">{props.jumlah[pilihan.nilai || "semua"]}</span>
            </span>
            <span className={cn("text-style-caption", sudahDipilih ? "font-semibold text-fg" : "text-fg-muted")}>
              {pilihan.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Pencarian baru dijalankan saat tombol Cari atau Enter ditekan; mengosongkan kotak langsung menampilkan semua lagi. */
function KotakCari({ kataDicari, cari }: { kataDicari: string; cari: (kata: string) => void }) {
  const [kata, setKata] = useState(kataDicari);
  const kirim = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    cari(kata.trim());
  };
  const ubah = (nilai: string) => {
    setKata(nilai);
    if (nilai === "") cari("");
  };
  return (
    <form role="search" onSubmit={kirim} className="flex w-full gap-2 md:w-80">
      <InputGroup className="h-11 rounded-md border-border-input bg-surface">
        <InputGroupAddon>
          <SearchIcon aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={kata}
          onChange={(e) => ubah(e.target.value)}
          placeholder="Cari nama atau kode produk"
          aria-label="Cari produk"
          className="h-full"
        />
      </InputGroup>
      <Button type="submit" variant="outline" className="h-11 shrink-0">
        Cari
      </Button>
    </form>
  );
}

function SaringanCabang({ cabangId, ubah }: { cabangId: string; ubah: (v: string) => void }) {
  const ringkasan = useRingkasanPeringatan();
  return (
    <NativeSelect
      size="lg"
      aria-label="Cabang"
      value={cabangId}
      onChange={(e) => ubah(e.target.value)}
      className="w-full md:w-48"
    >
      <NativeSelectOption value="">Semua cabang</NativeSelectOption>
      {(ringkasan.data?.perCabang ?? []).map((c) => (
        <NativeSelectOption key={c.cabangId} value={String(c.cabangId)}>
          {c.nama} ({c.jumlah} aktif)
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

type PropsKosong = { filter: FilterPeringatan; adaSaringan: boolean; hapusSaringan: () => void };

function KosongPeringatan(props: PropsKosong) {
  const { filter } = props;
  // Hanya menyaring tingkat tanpa kata kunci: kosongnya kabar baik, bukan pencarian yang meleset.
  if (filter.tingkat !== undefined && filter.q === undefined) {
    const keadaan = filter.tingkat === "habis" ? "habis" : "menipis";
    return <KeadaanKosong judul={`Tidak ada stok yang ${keadaan}`} keterangan="Pilih Semua untuk melihat peringatan lain." />;
  }
  if (props.adaSaringan) {
    return (
      <KeadaanKosong
        judul="Tidak ada yang cocok"
        keterangan="Coba kata lain atau hapus filter."
        aksi={
          <Button variant="outline" className="h-11" onClick={props.hapusSaringan}>
            Hapus filter
          </Button>
        }
      />
    );
  }
  if (filter.status === "ditutup") {
    return (
      <KeadaanKosong
        judul="Belum ada riwayat"
        keterangan="Peringatan yang tertutup dalam 30 hari terakhir akan tampil di sini."
      />
    );
  }
  return (
    <KeadaanKosong
      judul="Semua stok aman"
      keterangan="Tidak ada stok yang menyentuh batas minimum. Peringatan baru akan muncul di sini tanpa perlu memuat ulang."
    />
  );
}

type PropsDaftar = {
  filter: FilterPeringatan;
  disorot: ReadonlySet<number>;
  tampilkanCabang: boolean;
  adaSaringan: boolean;
  hapusSaringan: () => void;
};

/**
 * Halaman kembali ke 1 setiap saringan berubah. Komponen sengaja tidak dipasang ulang lewat `key`, supaya
 * daftar lama tetap tampil (dipudarkan) selama hasil saringan baru dimuat, bukan berkedip jadi kerangka.
 */
function useHalamanPerSaringan(filter: FilterPeringatan): [number, (halaman: number) => void] {
  const kunciSaringan = JSON.stringify(filter);
  const [posisi, setPosisi] = useState({ kunciSaringan, halaman: 1 });
  const halaman = posisi.kunciSaringan === kunciSaringan ? posisi.halaman : 1;
  return [halaman, (baru: number) => setPosisi({ kunciSaringan, halaman: baru })];
}

function DaftarPeringatan(props: PropsDaftar) {
  const [halaman, setHalaman] = useHalamanPerSaringan(props.filter);
  const daftar = useDaftarPeringatan({ ...props.filter, halaman, per: PER_HALAMAN });
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat peringatan..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;

  const data = daftar.data.data;
  if (data.length === 0) {
    return <KosongPeringatan filter={props.filter} adaSaringan={props.adaSaringan} hapusSaringan={props.hapusSaringan} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <ul
        aria-busy={daftar.isPlaceholderData}
        className={cn("grid gap-3 lg:grid-cols-2", daftar.isPlaceholderData && "opacity-60")}
      >
        {data.map((p) => (
          <li key={p.id}>
            <KartuPeringatan p={p} disorot={props.disorot.has(p.id)} tampilkanCabang={props.tampilkanCabang} />
          </li>
        ))}
      </ul>
      <NavigasiHalaman halaman={halaman} total={daftar.data.meta?.total ?? 0} per={PER_HALAMAN} pindah={setHalaman} />
    </div>
  );
}

function keFilter(status: StatusPeringatan, kata: string, cabangId: string, tingkat: PilihanTingkat): FilterPeringatan {
  return {
    status,
    q: kata.trim() || undefined,
    cabangId: cabangId ? Number(cabangId) : undefined,
    tingkat: status === "aktif" && tingkat ? tingkat : undefined,
  };
}

/** Admin hanya melihat cabangnya (dibatasi server); owner bisa menyaring cabang dan membuka pengaturan batas. */
export function LayarPeringatan({ peran }: { peran: Peran }) {
  useSegarkanPeringatanRealtime();
  const disorot = useSorotanPeringatanBaru();
  const ringkasan = useRingkasanPeringatan();
  const [tab, setTab] = useState<StatusPeringatan>("aktif");
  const [cabangId, setCabangId] = useState("");
  const [tingkat, setTingkat] = useState<PilihanTingkat>("");
  const [kataDicari, setKataDicari] = useState("");
  // Mengganti key mengosongkan isi kotak cari saat saringan dihapus dari keadaan kosong.
  const [versiKotakCari, setVersiKotakCari] = useState(0);
  const sudahOwner = peran === "owner";

  const jumlah = hitungJumlahTingkat(ringkasan.data, cabangId);
  const hapusSaringan = () => {
    setKataDicari("");
    setTingkat("");
    setVersiKotakCari((v) => v + 1);
  };
  const daftarUntuk = (status: StatusPeringatan) => {
    const filter = keFilter(status, kataDicari, cabangId, tingkat);
    const adaSaringan = filter.q !== undefined || filter.tingkat !== undefined;
    return (
      <DaftarPeringatan
        filter={filter}
        disorot={disorot}
        tampilkanCabang={sudahOwner}
        adaSaringan={adaSaringan}
        hapusSaringan={hapusSaringan}
      />
    );
  };

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Peringatan stok"
        keterangan="Muncul saat stok sama dengan atau di bawah batas minimum, dan tertutup sendiri saat stok kembali naik."
        aksi={
          sudahOwner ? (
            <Link href="/peringatan/batas" className={buttonVariants({ variant: "outline", className: "h-11" })}>
              <SettingsIcon aria-hidden />
              Atur batas minimum
            </Link>
          ) : null
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v === "ditutup" ? "ditutup" : "aktif")} className="gap-4">
        <TabsList className={KELAS_DAFTAR_TAB}>
          <TabsTrigger value="aktif" className={KELAS_TAB}>
            <BellRingIcon aria-hidden />
            Aktif
            {jumlah.semua > 0 ? <span className={KELAS_ANGKA_TAB}>{jumlah.semua}</span> : null}
          </TabsTrigger>
          <TabsTrigger value="ditutup" className={KELAS_TAB}>
            <HistoryIcon aria-hidden />
            Riwayat 30 hari
          </TabsTrigger>
        </TabsList>
        {/* Statistik di kiri, pencarian dan cabang di kanan; turun bertumpuk di layar sempit. */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {tab === "aktif" ? <PilihTingkat nilai={tingkat} jumlah={jumlah} ubah={setTingkat} /> : <span />}
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <KotakCari key={versiKotakCari} kataDicari={kataDicari} cari={setKataDicari} />
            {sudahOwner ? <SaringanCabang cabangId={cabangId} ubah={setCabangId} /> : null}
          </div>
        </div>
        <TabsContent value="aktif">{daftarUntuk("aktif")}</TabsContent>
        <TabsContent value="ditutup">{daftarUntuk("ditutup")}</TabsContent>
      </Tabs>
    </main>
  );
}
