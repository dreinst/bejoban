/**
 * Token sesi bertanda tangan (JWT HS256 lewat `jose`). Dipakai proxy dan server, jadi tidak boleh mengimpor database.
 *
 * Sesi berakhir sesudah 8 jam tanpa aktivitas: token berlaku 8 jam dan diperpanjang proxy setiap ada permintaan
 * (paling sering 5 menit sekali). Cookie sendiri disimpan lebih lama supaya token kedaluwarsa masih terbaca,
 * sehingga halaman masuk bisa menampilkan "Sesi berakhir" alih-alih form kosong biasa.
 */
import { errors, jwtVerify, SignJWT } from "jose";
import type { Peran, Sesi } from "./peran";

export const NAMA_COOKIE = "bejostock_sesi";
export const BATAS_DIAM_DETIK = 8 * 60 * 60;
export const PERPANJANG_SETIAP_DETIK = 5 * 60;
export const UMUR_COOKIE_DETIK = 7 * 24 * 60 * 60;

export type IsiToken = Pick<Sesi, "uid" | "peran" | "cabangId"> & { sessionVersion?: number };

export type HasilBacaToken =
  | { status: "sah"; isi: IsiToken; dibuat: number }
  | { status: "kedaluwarsa" }
  | { status: "tidak-ada" }
  | { status: "tidak-sah" };

function kunci(): Uint8Array {
  const rahasia = process.env.SESSION_SECRET;
  if (!rahasia || rahasia.length < 32) {
    throw new Error("SESSION_SECRET belum diisi atau kurang dari 32 karakter. Lihat .env.example.");
  }
  return new TextEncoder().encode(rahasia);
}

export async function buatToken(isi: IsiToken): Promise<string> {
  return new SignJWT(isi)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${BATAS_DIAM_DETIK}s`)
    .sign(kunci());
}

export async function bacaToken(token: string | undefined): Promise<HasilBacaToken> {
  if (!token) return { status: "tidak-ada" };
  try {
    const { payload } = await jwtVerify(token, kunci(), { algorithms: ["HS256"] });
    const { uid, peran, cabangId, sessionVersion } = payload as Record<string, unknown>;
    if (typeof uid !== "number" || (peran !== "owner" && peran !== "admin")) return { status: "tidak-sah" };
    if (cabangId !== null && typeof cabangId !== "number") return { status: "tidak-sah" };
    if (sessionVersion !== undefined && typeof sessionVersion !== "number") return { status: "tidak-sah" };
    return {
      status: "sah",
      isi: { uid, peran: peran as Peran, cabangId: cabangId as number | null, ...(sessionVersion !== undefined && { sessionVersion }) },
      dibuat: typeof payload.iat === "number" ? payload.iat : 0,
    };
  } catch (e) {
    if (e instanceof errors.JWTExpired) return { status: "kedaluwarsa" };
    return { status: "tidak-sah" };
  }
}

export const opsiCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: UMUR_COOKIE_DETIK,
};
