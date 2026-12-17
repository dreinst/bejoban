import { MinusIcon, TrendingDownIcon, TrendingUpIcon, type LucideIcon } from "lucide-react";
import { formatRupiah } from "@/lib/rupiah";
import { cn } from "@/lib/utils";
import { hitungSelisih } from "../hitung";

type Arah = "naik" | "turun" | "tetap";
type Props = { hargaLama: string; hargaBaru: string; denganRupiah?: boolean; className?: string };

/** Harga turun diberi latar kuning karena mengecilkan margin; ikon dan teks tersembunyi menyebut arahnya. */
const GAYA_ARAH: Record<Arah, { Ikon: LucideIcon; kelas: string; label: string }> = {
  naik: { Ikon: TrendingUpIcon, kelas: "bg-success-bg text-success-fg", label: "Naik" },
  turun: { Ikon: TrendingDownIcon, kelas: "bg-warning-bg text-fg", label: "Turun" },
  tetap: { Ikon: MinusIcon, kelas: "bg-surface-subtle text-fg-muted", label: "Tetap" },
};

function arahDari(selisih: number): Arah {
  if (selisih > 0) return "naik";
  if (selisih < 0) return "turun";
  return "tetap";
}

function bertanda(teks: string, selisih: number): string {
  return selisih > 0 ? `+${teks}` : teks;
}

/** Naik atau turunnya harga dalam satu chip, misalnya "+5,6%" atau "+Rp 50.000 · +5,6%". */
export function ChipSelisih({ hargaLama, hargaBaru, denganRupiah = false, className }: Props) {
  const { selisih, selisihPersen } = hitungSelisih(Number(hargaLama), Number(hargaBaru));
  const { Ikon, kelas, label } = GAYA_ARAH[arahDari(selisih)];
  const persen = bertanda(`${selisihPersen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`, selisih);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-md px-2 py-0.5 text-style-body-m-strong whitespace-nowrap",
        kelas,
        className,
      )}
    >
      <Ikon aria-hidden className="size-4" />
      <span className="sr-only">{label}</span>
      {denganRupiah ? `${bertanda(formatRupiah(selisih), selisih)} · ` : null}
      {persen}
    </span>
  );
}
