import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Varian = "utama" | "sekunder" | "ghost" | "bahaya";
type Ukuran = "s" | "m" | "l";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  varian?: Varian;
  ukuran?: Ukuran;
  memuat?: boolean;
};

// Tinggi tombol mengikuti Figma: S 36, M 40, L 48 (di HP minimal 44).
const ukuranClass: Record<Ukuran, string> = {
  s: "h-9 px-3 text-style-label-tombol-s",
  m: "h-10 px-4 text-style-label-tombol",
  l: "h-12 px-6 text-style-label-tombol-l",
};

const varianClass: Record<Varian, string> = {
  utama:
    "bg-accent text-on-accent border-b-[3px] border-accent-edge shadow-tombol hover:bg-accent-hover disabled:opacity-50",
  sekunder:
    "bg-surface text-fg border border-border-strong hover:bg-secondary-hover disabled:opacity-50",
  ghost: "bg-transparent text-fg hover:bg-secondary-hover disabled:opacity-50",
  bahaya:
    "bg-danger text-on-danger border-b-[3px] border-danger-edge shadow-tombol hover:bg-danger-hover disabled:opacity-50",
};

export function Button({
  varian = "utama",
  ukuran = "m",
  memuat = false,
  className,
  children,
  disabled,
  type = "button",
  ...sisa
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:cursor-not-allowed",
        ukuranClass[ukuran],
        varianClass[varian],
        className,
      )}
      {...sisa}
    >
      {memuat ? (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      {children}
    </button>
  );
}
