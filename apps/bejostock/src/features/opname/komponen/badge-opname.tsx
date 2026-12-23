import {
  CircleCheckIcon,
  ClockIcon,
  FilePenLineIcon,
  PackageXIcon,
  PencilLineIcon,
  SearchXIcon,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { angka } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KELAS_ALASAN, LABEL_ALASAN, LABEL_STATUS, VARIAN_STATUS, warnaSelisih } from "../label";
import type { AlasanSelisih, StatusOpname } from "../tipe";

const IKON_ALASAN: Record<AlasanSelisih, LucideIcon> = {
  rusak: PackageXIcon,
  hilang: SearchXIcon,
  salah_catat: PencilLineIcon,
};

const IKON_STATUS: Record<StatusOpname, LucideIcon> = {
  DRAFT: FilePenLineIcon,
  SUBMITTED: ClockIcon,
  FINALIZED: CircleCheckIcon,
};

/** Alasan selisih sebagai badge berwarna; dipakai di pilihan alasan, tabel, dan ringkasan. */
export function BadgeAlasan({ alasan }: { alasan: AlasanSelisih }): React.JSX.Element {
  const Ikon = IKON_ALASAN[alasan];
  return (
    <Badge variant="outline" className={KELAS_ALASAN[alasan]}>
      <Ikon aria-hidden />
      {LABEL_ALASAN[alasan]}
    </Badge>
  );
}

export function BadgeStatus({ status }: { status: StatusOpname }): React.JSX.Element {
  const Ikon = IKON_STATUS[status];
  return (
    <Badge variant={VARIAN_STATUS[status]}>
      <Ikon aria-hidden />
      {LABEL_STATUS[status]}
    </Badge>
  );
}

/** "+3", "-2", atau "0" dengan pemisah ribuan dan warna. */
export function TeksSelisih({ selisih, className }: { selisih: number; className?: string }): React.JSX.Element {
  const tanda = selisih > 0 ? "+" : "";
  return (
    <span className={cn("font-bold tabular-nums", warnaSelisih(selisih), className)}>
      {tanda}
      {angka(selisih)}
    </span>
  );
}
