import { ArrowLeftIcon, MessageSquareWarningIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatWaktuWIB } from "@/lib/waktu";
import type { OpnameDetailDto } from "../tipe";
import { BadgeStatus } from "./badge-opname";

function TautanKembali() {
  return (
    <Link
      href="/opname"
      className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 h-11 self-start text-fg-muted md:h-9" })}
    >
      <ArrowLeftIcon aria-hidden />
      Stok opname
    </Link>
  );
}

function Info({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-style-caption text-fg-muted">{label}</dt>
      <dd className="text-style-body-m">{children}</dd>
    </div>
  );
}

/** Jejak opname: siapa membuat, kapan dikirim, dan siapa memfinalisasi (bagian yang belum terjadi diberi "–"). */
function KartuInfo({ o }: { o: OpnameDetailDto }) {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-6 lg:grid-cols-4">
      <Info label="Cabang">
        <span className="flex items-center gap-1">
          <StoreIcon aria-hidden className="size-4 text-fg-muted" />
          {o.cabang.nama}
        </span>
      </Info>
      <Info label="Dibuat">
        {formatWaktuWIB(o.tanggal)}
        <span className="block text-style-body-s text-fg-muted">oleh {o.penginput.username}</span>
      </Info>
      <Info label="Dikirim">{o.submittedAt ? formatWaktuWIB(o.submittedAt) : "–"}</Info>
      <Info label="Difinalisasi">
        {o.finalizedAt ? formatWaktuWIB(o.finalizedAt) : "–"}
        {o.finalisator ? <span className="block text-style-body-s text-fg-muted">oleh {o.finalisator.username}</span> : null}
      </Info>
    </dl>
  );
}

export function KepalaDetailOpname({ o }: { o: OpnameDetailDto }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <TautanKembali />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-style-h1 md:text-style-display">{o.nomor}</h1>
          <BadgeStatus status={o.status} />
        </div>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
      </div>
      <KartuInfo o={o} />
    </div>
  );
}

/** Catatan owner saat opname dikembalikan; tetap tampil di draf supaya admin tahu apa yang harus dihitung ulang. */
export function CatatanOwner({ catatan }: { catatan: string | null }): React.JSX.Element | null {
  if (!catatan) return null;
  return (
    <Alert className="border-warning-line bg-warning-bg">
      <MessageSquareWarningIcon aria-hidden />
      <AlertTitle>Dikembalikan owner</AlertTitle>
      <AlertDescription className="whitespace-pre-line text-fg">{catatan}</AlertDescription>
    </Alert>
  );
}
