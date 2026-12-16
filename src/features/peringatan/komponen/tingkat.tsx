import { PackageXIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TingkatPeringatan } from "../tipe";

/** Bar tetap terlihat sedikit walau stok 0, supaya jelas itu bar yang kosong, bukan elemen yang hilang. */
const LEBAR_BAR_TERKECIL_PERSEN = 4;
const PERSEN_PENUH = 100;

type GayaTingkat = { label: string; Ikon: LucideIcon; lingkaran: string; bar: string; teks: string };

const GAYA: Record<TingkatPeringatan, GayaTingkat> = {
  habis: {
    label: "Habis",
    Ikon: PackageXIcon,
    lingkaran: "bg-error-bg text-error-fg",
    bar: "bg-error-solid",
    teks: "text-error-fg",
  },
  menipis: {
    label: "Menipis",
    Ikon: TriangleAlertIcon,
    lingkaran: "bg-warning-bg text-warning-fg",
    bar: "bg-warning-solid",
    teks: "text-fg",
  },
};

export function tingkatDari(jumlah: number): TingkatPeringatan {
  if (jumlah === 0) return "habis";
  return "menipis";
}

export function labelTingkat(tingkat: TingkatPeringatan): string {
  return GAYA[tingkat].label;
}

export function IkonTingkat({ tingkat, className }: { tingkat: TingkatPeringatan; className?: string }) {
  const { Ikon, lingkaran } = GAYA[tingkat];
  return (
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full", lingkaran, className)}>
      <Ikon className="size-5" />
    </span>
  );
}

function persenTerisi(jumlah: number, batas: number): number {
  if (batas <= 0) return PERSEN_PENUH;
  const persen = Math.min(jumlah / batas, 1) * PERSEN_PENUH;
  return Math.max(persen, LEBAR_BAR_TERKECIL_PERSEN);
}

/** Bar sisa stok dibanding batas minimum. Angkanya sudah tertulis di sebelahnya, jadi bar disembunyikan dari pembaca layar. */
export function BarStok({ jumlah, batas, className }: { jumlah: number; batas: number; className?: string }) {
  const { bar } = GAYA[tingkatDari(jumlah)];
  return (
    <div aria-hidden className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle", className)}>
      <div className={cn("h-full rounded-full", bar)} style={{ width: `${persenTerisi(jumlah, batas)}%` }} />
    </div>
  );
}

/** "0 dari 5 pcs" dengan angka sisa ditebalkan sesuai tingkat. */
export function AngkaStok({ jumlah, batas }: { jumlah: number; batas: number }) {
  const { teks } = GAYA[tingkatDari(jumlah)];
  return (
    <p className="text-style-body-s text-fg-muted">
      Sisa <span className={cn("text-style-body-m-strong", teks)}>{jumlah}</span> dari batas {batas} pcs
    </p>
  );
}
