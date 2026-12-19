import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/*
 * Pola latar halaman masuk: chevron, garis miring, dan bendera finis.
 * Semua hanya CSS (tanpa gambar dan paket baru), warnanya dari token tema.
 */

// Ornamen chevron dari "Komponen / Ornamen" di Figma, dipakai sebagai mask supaya warnanya dari kelas bg.
const MASK_CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='56'%3E%3Cpath d='M8 4l16 24L8 52h10l16-24L18 4z' fill='black'/%3E%3C/svg%3E\")";

const GAYA_CHEVRON: CSSProperties = {
  maskImage: MASK_CHEVRON,
  WebkitMaskImage: MASK_CHEVRON,
};

// Dua baris kotak 10 px seperti bendera finis; abu tua yang mendekati hitam latar supaya tetap halus.
const GAYA_BENDERA_FINIS: CSSProperties = {
  backgroundImage: "repeating-conic-gradient(var(--color-gray-800) 0 25%, transparent 0 50%)",
  backgroundSize: "20px 20px",
};

export function PolaChevron({ className }: { className?: string }): React.ReactElement {
  return <div aria-hidden className={cn("absolute inset-0 bg-white/[0.07]", className)} style={GAYA_CHEVRON} />;
}

/** Garis miring tipis seperti garis kecepatan; warna garis dari kelas `text-*` (currentColor). */
export function GarisDiagonal({ className }: { className?: string }): React.ReactElement {
  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 bg-[repeating-linear-gradient(135deg,currentColor_0_1px,transparent_1px_16px)]",
        className,
      )}
    />
  );
}

export function BenderaFinis({ className }: { className?: string }): React.ReactElement {
  return (
    <div
      aria-hidden
      className={cn("h-5 w-full opacity-90 [mask-image:linear-gradient(90deg,black_20%,transparent_85%)]", className)}
      style={GAYA_BENDERA_FINIS}
    />
  );
}

