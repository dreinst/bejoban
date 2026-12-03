import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type NadaBadge =
  | "sukses"
  | "peringatan"
  | "bahaya"
  | "netral"
  | "gelap"
  | "garis"
  | "owner";

// Warna status selalu disertai teks. Biru tidak dipakai: info memakai abu netral.
const nadaClass: Record<NadaBadge, string> = {
  sukses: "bg-success-bg text-success-fg border-success-line",
  peringatan: "bg-warning-bg text-warning-fg border-warning-line",
  bahaya: "bg-error-bg text-error-fg border-error-line",
  netral: "bg-info-bg text-info-fg border-info-line",
  gelap: "bg-inverse text-fg-inverse border-transparent",
  garis: "bg-surface text-fg border-border-strong",
  owner: "bg-accent text-on-accent border-transparent",
};

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & { nada?: NadaBadge };

export function Badge({ nada = "netral", className, ...sisa }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-bold leading-4",
        nadaClass[nada],
        className,
      )}
      {...sisa}
    />
  );
}
