import { CircleCheckIcon, PackageXIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react";
import { statusCabang, type StatusStok } from "@/features/stok/status";
import { cn } from "@/lib/utils";

/** Bar tetap terlihat sedikit walau stok 0, supaya jelas itu bar yang kosong, bukan elemen yang hilang. */
const LEBAR_BAR_TERKECIL_PERSEN = 4;
const PERSEN_PENUH = 100;

type VarianBadge = "destructive" | "peringatan" | "sukses";
type GayaStatus = {
  label: string;
  Ikon: LucideIcon;
  lingkaran: string;
  bar: string;
  teks: string;
  badge: VarianBadge;
};

/*
 * Status (habis/menipis/aman) selalu dihitung dengan statusCabang() dari area stok, supaya halaman peringatan
 * dan halaman stok lintas cabang tidak pernah berbeda pendapat. Di sini hanya gaya tampilannya.
 */
const GAYA: Record<StatusStok, GayaStatus> = {
  habis: {
    label: "Habis",
    Ikon: PackageXIcon,
    lingkaran: "bg-error-bg text-error-fg",
    bar: "bg-error-solid",
    teks: "text-error-fg",
    badge: "destructive",
  },
  menipis: {
    label: "Menipis",
    Ikon: TriangleAlertIcon,
    lingkaran: "bg-warning-bg text-warning-fg",
    bar: "bg-warning-solid",
    teks: "text-fg",
    badge: "peringatan",
  },
  aman: {
    label: "Aman",
    Ikon: CircleCheckIcon,
    lingkaran: "bg-success-bg text-success-fg",
    bar: "bg-success-solid",
    teks: "text-fg",
    badge: "sukses",
  },
};

export function labelStatus(status: StatusStok): string {
  return GAYA[status].label;
}

export function varianBadgeStatus(status: StatusStok): VarianBadge {
  return GAYA[status].badge;
}

export function IkonStatus({ status, className }: { status: StatusStok; className?: string }) {
  const { Ikon, lingkaran } = GAYA[status];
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
  const { bar } = GAYA[statusCabang(jumlah, batas)];
  return (
    <div aria-hidden className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle", className)}>
      <div className={cn("h-full rounded-full", bar)} style={{ width: `${persenTerisi(jumlah, batas)}%` }} />
    </div>
  );
}

/** "Sisa 0 dari batas 5 pcs" dengan angka sisa ditebalkan sesuai status. */
export function AngkaStok({ jumlah, batas }: { jumlah: number; batas: number }) {
  const { teks } = GAYA[statusCabang(jumlah, batas)];
  return (
    <p className="text-style-body-s text-fg-muted">
      Sisa <span className={cn("text-style-body-m-strong", teks)}>{jumlah}</span> dari batas {batas} pcs
    </p>
  );
}
