/**
 * Pemanggil /api/v1 dari browser (dipakai di queryFn dan mutationFn React Query).
 * Respons gagal dilempar sebagai GalatKlien yang membawa kode dan detail per field dari server.
 */
import type { DetailGalat, KodeGalat, Meta } from "./api";

export class GalatKlien extends Error {
  constructor(
    public readonly status: number,
    public readonly kode: KodeGalat,
    pesan: string,
    public readonly detail?: DetailGalat,
  ) {
    super(pesan);
    this.name = "GalatKlien";
  }
}

export type ResponsApi<T> = { data: T; meta?: Meta };

type IsiGalat = { error?: { kode: KodeGalat; pesan: string; detail?: DetailGalat } } | null;

const PESAN_JARINGAN = "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";

async function bacaGalat(res: Response): Promise<GalatKlien> {
  const isi: IsiGalat = await res.json().catch(() => null);
  if (!isi?.error) return new GalatKlien(res.status, "GALAT", "Terjadi kesalahan di server. Coba lagi.");
  return new GalatKlien(res.status, isi.error.kode, isi.error.pesan, isi.error.detail);
}

export async function panggilApi<T>(
  url: string,
  opsi: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<ResponsApi<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: opsi.method ?? "GET",
      headers: opsi.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
    });
  } catch {
    throw new GalatKlien(0, "GALAT", PESAN_JARINGAN);
  }
  if (!res.ok) throw await bacaGalat(res);
  const isi: ResponsApi<T> = await res.json();
  return isi;
}

/** Pesan yang aman ditampilkan untuk galat apa pun. */
export function pesanGalat(galat: unknown): string {
  if (galat instanceof GalatKlien) return galat.message;
  return "Terjadi kesalahan. Coba lagi.";
}
