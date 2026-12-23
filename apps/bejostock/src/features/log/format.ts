import type { Prisma } from "@/generated/prisma/client";
import type { DetailGalatHttp } from "./galat-http";

export function judulLog(kode: string): string {
  if (kode === "galat_http") return "Galat HTTP";
  if (kode === "http") return "HTTP";
  const teks = kode.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase();
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

export function rincianGalatHttp(galat: DetailGalatHttp | null) {
  if (!galat) return [];
  const data = {
    Pesan: galat.pesan,
    Kode: galat.kode,
    Status: galat.status,
    Metode: galat.metode,
    Jalur: galat.jalur,
    Jumlah: galat.jumlah,
    Hulu: galat.hulu === "layanan-ai" ? "Layanan AI" : null,
    Durasi: galat.durasiMs === null ? null : `${galat.durasiMs} ms`,
    "ID cabang": galat.cabangId,
    "ID permintaan": galat.idPermintaan,
  };
  return Object.entries(data).flatMap(([label, nilai]) => nilai === null ? [] : [{ label, nilai: String(nilai) }]);
}

export function rincianLog(detail: Prisma.JsonValue): { label: string; nilai: string }[] {
  if (detail === null) return [];
  const entri = typeof detail === "object" && !Array.isArray(detail) ? Object.entries(detail) : [["keterangan", detail]];
  return entri.filter(([k]) => k !== "sidikInput").map(([k, v]) => ({
    label: judulLog(String(k)),
    nilai: v == null ? "—" : typeof v === "boolean" ? v ? "Ya" : "Tidak" : typeof v === "object" ? JSON.stringify(v, null, 2) : String(v),
  }));
}
