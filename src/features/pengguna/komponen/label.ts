import type { Peran } from "@/features/auth/peran";
import type { PenggunaDto } from "../tipe";

export const LABEL_PERAN: Record<Peran, string> = { owner: "Owner", admin: "Admin cabang" };

export const PILIHAN_PERAN: { value: Peran; label: string }[] = [
  { value: "admin", label: "Admin cabang" },
  { value: "owner", label: "Owner (semua cabang)" },
];

export function teksCabang(p: Pick<PenggunaDto, "peran" | "namaCabang">): string {
  return p.peran === "owner" ? "Semua cabang" : (p.namaCabang ?? "-");
}
