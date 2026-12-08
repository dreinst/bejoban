/**
 * Helper route handler /api/v1 (docs/prd/00-konteks-umum.md bagian 7).
 *
 *   export const POST = tanganiRute(async (req) => {
 *     const sesi = await wajibPeran("owner");
 *     const isi = validasi(skemaKategori, await bacaJson(req));
 *     return responsSukses(await buatKategori(sesi, isi), undefined, 201);
 *   });
 *
 * Sengaja tanpa "server-only" dan tanpa impor modul server, supaya bisa diuji langsung dengan node:test.
 */
import Joi from "joi";

export type KodeGalat =
  | "FORMAT"
  | "BELUM_MASUK"
  | "DITOLAK"
  | "TIDAK_DITEMUKAN"
  | "KONFLIK"
  | "VALIDASI"
  | "GALAT";

export type DetailGalat = Record<string, string>;

export class GalatApi extends Error {
  constructor(
    public readonly status: number,
    public readonly kode: KodeGalat,
    pesan: string,
    public readonly detail?: DetailGalat,
  ) {
    super(pesan);
    this.name = "GalatApi";
  }
}

export type Meta = { halaman: number; per: number; total: number };

const TANPA_CACHE = { "Cache-Control": "no-store" };

export function responsSukses<T>(data: T, meta?: Meta, status = 200): Response {
  return Response.json(meta ? { data, meta } : { data }, { status, headers: TANPA_CACHE });
}

export function responsGalat(g: GalatApi): Response {
  return Response.json(
    { error: { kode: g.kode, pesan: g.message, ...(g.detail ? { detail: g.detail } : {}) } },
    { status: g.status, headers: TANPA_CACHE },
  );
}

/** Isi body JSON. JSON rusak menjadi 400 FORMAT. */
export async function bacaJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new GalatApi(400, "FORMAT", "Format data tidak dapat dibaca.");
  }
}

/** Body boleh kosong (misalnya tombol tanpa catatan) dan dibaca sebagai {}. JSON rusak tetap 400 FORMAT. */
export async function bacaJsonOpsional(req: Request): Promise<unknown> {
  const teks = await req.text();
  if (teks.trim() === "") return {};
  try {
    return JSON.parse(teks);
  } catch {
    throw new GalatApi(400, "FORMAT", "Format data tidak dapat dibaca.");
  }
}

// ---------------------------------------------------------------------------
// Validasi Joi dengan pesan Bahasa Indonesia
// ---------------------------------------------------------------------------

/** Pesan bawaan Joi dalam Bahasa Indonesia. Skema boleh menimpa lewat `.label()` atau `.messages()`. */
export const pesanJoi: Joi.LanguageMessages = {
  "any.required": "{#label} wajib diisi",
  "any.only": "{#label} tidak termasuk pilihan yang tersedia",
  "any.invalid": "{#label} tidak boleh bernilai ini",
  "any.unknown": "{#label} tidak boleh dikirim",
  "object.unknown": "{#label} tidak dikenal",
  "object.base": "{#label} harus berupa objek",
  "string.base": "{#label} harus berupa teks",
  "string.empty": "{#label} wajib diisi",
  "string.min": "{#label} minimal {#limit} karakter",
  "string.max": "{#label} maksimal {#limit} karakter",
  "string.pattern.base": "Format {#label} tidak sesuai",
  "number.base": "{#label} harus berupa angka",
  "number.integer": "{#label} harus bilangan bulat",
  "number.min": "{#label} minimal {#limit}",
  "number.max": "{#label} maksimal {#limit}",
  "number.greater": "{#label} harus lebih dari {#limit}",
  "number.less": "{#label} harus kurang dari {#limit}",
  "number.positive": "{#label} harus lebih dari 0",
  "number.unsafe": "{#label} terlalu besar",
  "boolean.base": "{#label} harus ya atau tidak",
  "date.base": "{#label} harus berupa tanggal",
  "date.max": "{#label} tidak boleh melewati {#limit}",
  "date.min": "{#label} tidak boleh sebelum {#limit}",
  "array.base": "{#label} harus berupa daftar",
  "array.min": "{#label} minimal berisi {#limit} baris",
  "array.max": "{#label} maksimal berisi {#limit} baris",
  "array.unique": "{#label} tidak boleh berisi baris ganda",
  "array.includesRequiredUnknowns": "{#label} belum lengkap",
};

/** Opsi validasi yang dipakai server dan form (`joiResolver(skema, opsiJoi)`). */
export const opsiJoi: Joi.ValidationOptions = {
  abortEarly: false,
  messages: pesanJoi,
  errors: { wrap: { label: false } },
};

/** Validasi lalu kembalikan nilai yang sudah dikonversi. Gagal melempar Joi.ValidationError (jadi 422). */
export function validasi<T>(skema: Joi.Schema<T>, nilai: unknown): T {
  const { value, error } = skema.validate(nilai, opsiJoi);
  if (error) throw error;
  return value;
}

/** Ubah galat Joi menjadi detail per field, misalnya { "baris.0.jumlah": "Jumlah harus lebih dari 0" }. */
export function detailDariJoi(galat: Joi.ValidationError): DetailGalat {
  const detail: DetailGalat = {};
  for (const d of galat.details) {
    const kunci = d.path.length ? d.path.join(".") : "_";
    detail[kunci] ??= d.message;
  }
  return detail;
}

// ---------------------------------------------------------------------------
// Halaman daftar
// ---------------------------------------------------------------------------

/** Baca ?halaman=&per= (default 1 dan 20, per maksimal 100). */
export function ambilHalaman(url: string | URL): { halaman: number; per: number; lewati: number } {
  const q = new URL(url).searchParams;
  const bulat = (v: string | null, awal: number) => {
    const n = Number(v);
    return v !== null && Number.isInteger(n) && n > 0 ? n : awal;
  };
  const halaman = bulat(q.get("halaman"), 1);
  const per = Math.min(bulat(q.get("per"), 20), 100);
  return { halaman, per, lewati: (halaman - 1) * per };
}

/** Id dari segmen URL (`/produk/41`). Bukan bilangan bulat positif → 404, karena alamat itu memang tidak ada. */
export function bacaId(nilai: string): number {
  const id = Number(nilai);
  if (!Number.isInteger(id) || id <= 0) throw new GalatApi(404, "TIDAK_DITEMUKAN", "Data tidak ditemukan.");
  return id;
}

// ---------------------------------------------------------------------------
// Pembungkus route handler
// ---------------------------------------------------------------------------

function namaGalat(e: unknown): string | undefined {
  return e instanceof Error ? e.name : undefined;
}

/** Ubah galat apa pun menjadi GalatApi. Dipisah dari tanganiRute supaya bisa diuji. */
export function keGalatApi(e: unknown): GalatApi {
  if (e instanceof GalatApi) return e;
  if (Joi.isError(e)) {
    return new GalatApi(422, "VALIDASI", "Periksa kembali isian.", detailDariJoi(e));
  }
  // Prisma: pelanggaran UNIQUE.
  if (typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002") {
    return new GalatApi(409, "KONFLIK", "Data yang sama sudah ada.");
  }
  // Galat dari modul Andrew (dicek lewat nama supaya file ini tidak mengimpor modul server).
  switch (namaGalat(e)) {
    case "GalatAkses":
    case "GalatAksesCabang":
      return new GalatApi(403, "DITOLAK", (e as Error).message);
    case "GalatStok":
      return new GalatApi(422, "VALIDASI", (e as Error).message);
  }
  return new GalatApi(500, "GALAT", "Terjadi kesalahan di server. Coba lagi.");
}

/**
 * Bungkus route handler: tangkap galat, ubah ke format galat API, dan jangan bocorkan stack trace.
 * Galat 500 dicatat ke konsol server.
 */
export function tanganiRute<C>(
  fn: (req: Request, ctx: C) => Promise<Response>,
): (req: Request, ctx: C) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      const g = keGalatApi(e);
      if (g.status === 500) console.error(`Galat di ${req.method} ${new URL(req.url).pathname}`, e);
      return responsGalat(g);
    }
  };
}
