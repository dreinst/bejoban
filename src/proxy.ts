import { NextResponse, type NextRequest } from "next/server";
import { bolehBukaHalaman } from "@/features/auth/peran";
import { bacaToken, buatToken, NAMA_COOKIE, opsiCookie, PERPANJANG_SETIAP_DETIK } from "@/features/auth/token";

/**
 * Lapis pertama penjagaan: cek token, perpanjang sesi yang aktif, dan tolak peran yang salah dengan status 403.
 * Proxy tidak membaca database. Lapis kedua (akun nonaktif, peran berubah) ada di `wajibAkses` dan `wajibAksi`
 * di src/features/auth/sesi.ts, yang dipanggil setiap halaman dan aksi.
 *
 * Catatan: di `next start`, halaman /akses-ditolak hasil rewrite tetap tampil benar, tetapi status HTTP-nya 200
 * karena kerangka partial prerender sudah terkirim lebih dulu. Di `next dev` statusnya 403. Isi halaman owner
 * tidak ikut terkirim. API memakai status 403 sungguhan.
 */
export async function proxy(req: NextRequest) {
  const jalur = req.nextUrl.pathname;
  if (jalur === "/") return NextResponse.next();

  const token = await bacaToken(req.cookies.get(NAMA_COOKIE)?.value);
  if (token.status !== "sah") {
    const ke = new URL("/masuk", req.url);
    ke.searchParams.set("ke", jalur + req.nextUrl.search);
    if (token.status === "kedaluwarsa") ke.searchParams.set("sesi", "berakhir");
    const res = NextResponse.redirect(ke);
    if (token.status !== "tidak-ada") res.cookies.delete(NAMA_COOKIE);
    return res;
  }

  const res = bolehBukaHalaman(token.isi, jalur)
    ? NextResponse.next()
    : NextResponse.rewrite(new URL(`/akses-ditolak?dari=${encodeURIComponent(jalur)}`, req.url), { status: 403 });

  // Sesi berakhir sesudah 8 jam tanpa aktivitas: setiap permintaan memperpanjang token, paling sering 5 menit sekali.
  if (Date.now() / 1000 - token.dibuat > PERPANJANG_SETIAP_DETIK) {
    res.cookies.set(NAMA_COOKIE, await buatToken(token.isi), opsiCookie);
  }
  return res;
}

export const config = {
  // Semua halaman kecuali halaman masuk, panduan gaya, route API (menjaga dirinya sendiri), dan berkas statis.
  matcher: ["/((?!api/|_next/|masuk|style|favicon\\.ico|.*\\.[a-z0-9]+$).*)"],
};
