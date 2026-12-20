/**
 * Helper route handler /api/v1 (docs/prd/00-konteks-umum.md bagian 7).
 *
 *   export const POST = tanganiRute(async (req) => {
 *     const sesi = await wajibPeran("owner");
 *     const isi = validasi(skemaKategori, await bacaJson(req));
 *     return responsSukses(await buatKategori(sesi, isi), undefined, 201);
 *   });
 *
 * Sengaja tanpa "server-only" dan tanpa impor statis modul server, supaya bisa diuji langsung dengan node:test.
 */
import Joi from "joi";
import type { DetailGalatHttp } from "@/features/log/galat-http";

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

// Simpan metadata di luar respons agar audit tidak membaca atau menggandakan aliran.
type InfoGalat = Pick<DetailGalatHttp, "pesan"> & Partial<Pick<DetailGalatHttp, "kode" | "hulu" | "durasiMs">>;
const galatRespons = new WeakMap<Response, InfoGalat>();

export function tandaiGalat(respons: Response, info: InfoGalat) {
  galatRespons.set(respons, info);
  return respons;
}

export function responsGalat(g: GalatApi): Response {
  const respons = Response.json(
    { error: { kode: g.kode, pesan: g.message, ...(g.detail ? { detail: g.detail } : {}) } },
    { status: g.status, headers: TANPA_CACHE },
  );
  return tandaiGalat(respons, { kode: g.kode, pesan: g.message });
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

export const HALAMAN_AWAL = 1;
export const PER_HALAMAN_BAWAAN = 20;
export const PER_HALAMAN_MAKSIMAL = 100;

/** Bilangan bulat positif dari query string; selain itu nilai bawaan. */
function bulatPositif(nilai: string | null, bawaan: number): number {
  if (nilai === null) return bawaan;
  const n = Number(nilai);
  if (!Number.isInteger(n) || n <= 0) return bawaan;
  return n;
}

/** Baca ?halaman=&per= (bawaan 1 dan 20, per maksimal 100). */
export function ambilHalaman(url: string | URL): { halaman: number; per: number; lewati: number } {
  const q = new URL(url).searchParams;
  const halaman = bulatPositif(q.get("halaman"), HALAMAN_AWAL);
  const per = Math.min(bulatPositif(q.get("per"), PER_HALAMAN_BAWAAN), PER_HALAMAN_MAKSIMAL);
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

/** Prisma: pelanggaran UNIQUE. Dicek lewat kode supaya file ini tidak mengimpor runtime Prisma. */
function apakahGalatUnik(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

/** Galat dari modul Andrew, dicek lewat nama supaya file ini tidak mengimpor modul server. */
function dariGalatModul(e: Error): GalatApi | null {
  switch (e.name) {
    case "GalatAkses":
    case "GalatAksesCabang":
      return new GalatApi(403, "DITOLAK", e.message);
    case "GalatStok":
      return new GalatApi(422, "VALIDASI", e.message);
  }
  return null;
}

/** Ubah galat apa pun menjadi GalatApi. Dipisah dari tanganiRute supaya bisa diuji. */
export function keGalatApi(e: unknown): GalatApi {
  if (e instanceof GalatApi) return e;
  if (Joi.isError(e)) {
    return new GalatApi(422, "VALIDASI", "Periksa kembali isian.", detailDariJoi(e));
  }
  if (apakahGalatUnik(e)) return new GalatApi(409, "KONFLIK", "Data yang sama sudah ada.");
  const dariModul = e instanceof Error ? dariGalatModul(e) : null;
  if (dariModul) return dariModul;
  return new GalatApi(500, "GALAT", "Terjadi kesalahan di server. Coba lagi.");
}

/** Pesan untuk rute dengan format sendiri. Jangan menyalin isi respons ke log. */
function galatLangsung(status: number, jalur: string): GalatApi {
  switch (status) {
    case 400: return new GalatApi(status, "FORMAT", "Produk tidak valid");
    case 401: return new GalatApi(status, "BELUM_MASUK",
      jalur === "/api/forecasting/perbarui" ? "Kunci jadwal tidak sah." : "Sesi berakhir");
    case 403: return new GalatApi(status, "DITOLAK", "Akses ditolak");
    case 404: return new GalatApi(status, "TIDAK_DITEMUKAN", "Produk tidak ditemukan");
    case 409: return new GalatApi(status, "KONFLIK", "Prediksi sedang diperbarui. Tunggu sampai selesai.");
    case 422: return new GalatApi(status, "VALIDASI", "Periksa kembali isian.");
    case 429: return new GalatApi(status, "GALAT", "Terlalu banyak permintaan.");
    default: return new GalatApi(status, "GALAT", "Terjadi kesalahan di server. Coba lagi.");
  }
}

async function catatRespons(req: Request, status: number, galat?: InfoGalat) {
  if (typeof window !== "undefined") return;
  const { catatGalatHttp, ambilSesi } = await import("@/features/log/server/catat-galat");
  const jalur = new URL(req.url).pathname;
  const g = galatLangsung(status, jalur);
  const sesi = await ambilSesi();
  await catatGalatHttp({
    status, kode: galat?.kode ?? g.kode, pesan: galat?.pesan ?? g.message, metode: req.method, jalur,
    hulu: galat?.hulu ?? null, durasiMs: galat?.durasiMs ?? null,
    penggunaId: sesi?.uid ?? null, cabangId: sesi?.cabangId ?? null,
    ip: req.headers.get("x-forwarded-for")?.split(",", 1)[0].trim() || req.headers.get("x-real-ip"),
  });
}

/** Batasi juga waktu muat modul dan pemeriksaan sesi. */
async function cobaCatat(req: Request, status: number, galat?: InfoGalat) {
  let pewaktu: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      catatRespons(req, status, galat),
      new Promise<void>((selesai) => { pewaktu = setTimeout(selesai, 500); }),
    ]);
  } catch {
    // Kegagalan audit tidak boleh mengubah respons atau galat asal.
  } finally {
    clearTimeout(pewaktu);
  }
}

/** Pertahankan respons asli, termasuk aliran SSE, dan teruskan lemparan ke penangan semula. */
export function pantauRute<A extends unknown[]>(fn: (req: Request, ...args: A) => Promise<Response>) {
  return async (req: Request, ...args: A) => {
    let res: Response;
    try {
      res = await fn(req, ...args);
    } catch (e) {
      await cobaCatat(req, 500);
      throw e;
    }
    if (res.status >= 400) await cobaCatat(req, res.status, galatRespons.get(res));
    return res;
  };
}

/** Ubah galat rute v1 ke format API sebelum dicatat. */
export function tanganiRute<C>(
  fn: (req: Request, ctx: C) => Promise<Response>,
): (req: Request, ctx: C) => Promise<Response> {
  return pantauRute(async (req, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      const g = keGalatApi(e);
      if (g.status === 500) console.error(`Galat di ${req.method} ${new URL(req.url).pathname}`, e);
      return responsGalat(g);
    }
  });
}
