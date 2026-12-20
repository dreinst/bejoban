import type { Prisma } from "@/generated/prisma/client";

export function judulLog(kode: string): string {
  if (kode === "galat_http") return "Galat HTTP";
  if (kode === "http") return "HTTP";
  if (kode === "durasiMs") return "Durasi (ms)";
  if (kode === "idPermintaan") return "ID permintaan";
  if (kode === "cabangId") return "ID cabang";
  const teks = kode.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase();
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

export function rincianLog(detail: Prisma.JsonValue): { label: string; nilai: string }[] {
  if (detail === null) return [];
  const entri = typeof detail === "object" && !Array.isArray(detail) ? Object.entries(detail) : [["keterangan", detail]];
  return entri.filter(([k]) => k !== "sidikInput").map(([k, v]) => ({
    label: judulLog(String(k)),
    nilai: v == null ? "—" : typeof v === "boolean" ? v ? "Ya" : "Tidak" : typeof v === "object" ? JSON.stringify(v, null, 2) : String(v),
  }));
}
