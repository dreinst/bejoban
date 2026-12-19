import { ArrowLeftRightIcon, BanIcon, FileClockIcon, TagIcon, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { JenisTinjauan } from "../tipe";
import { LABEL_JENIS } from "./label";

type Gaya = { Ikon: LucideIcon; varian: "outline" | "gelap"; kelas?: string };

/**
 * Tiap jenis berwarna dan berikon sendiri supaya tidak tertukar dengan badge status (kuning, hijau, merah).
 * Tema Figma tidak punya biru (token info netral), jadi transfer memakai badge gelap.
 */
const GAYA_JENIS: Record<JenisTinjauan, Gaya> = {
  diskon: { Ikon: TagIcon, varian: "outline", kelas: "border-accent-line bg-accent-subtle text-accent-fg" },
  void: { Ikon: BanIcon, varian: "outline", kelas: "border-error-line bg-error-bg text-error-fg" },
  susulan: { Ikon: FileClockIcon, varian: "outline", kelas: "border-border-default bg-surface-subtle text-fg" },
  transfer: { Ikon: ArrowLeftRightIcon, varian: "gelap" },
};

export function BadgeJenis({ jenis }: { jenis: JenisTinjauan }) {
  const { Ikon, varian, kelas } = GAYA_JENIS[jenis];
  return (
    <Badge variant={varian} className={kelas}>
      <Ikon aria-hidden />
      {LABEL_JENIS[jenis]}
    </Badge>
  );
}
