import { Ikon } from "@/components/ikon";
import { Badge } from "@/components/ui";
import { LABEL_STATUS, type StatusStok } from "./status";

const NADA = { habis: "bahaya", menipis: "peringatan", aman: "sukses" } as const;
const IKON = { habis: "galat", menipis: "peringatan", aman: "centang" } as const;

export function LencanaStatus({ status }: { status: StatusStok }) {
  return (
    <Badge nada={NADA[status]} className="whitespace-nowrap">
      <Ikon nama={IKON[status]} className="size-3" />
      {LABEL_STATUS[status]}
    </Badge>
  );
}
