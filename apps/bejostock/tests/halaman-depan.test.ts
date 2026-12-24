import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";

process.env.SESSION_SECRET ??= "rahasia-uji-halaman-depan-0123456789";

async function buka(jalur: string, cookie?: string) {
  const { proxy } = await import("../src/proxy");
  const res = await proxy(new NextRequest(`https://stok.uji${jalur}`, { headers: cookie ? { cookie } : {} }));
  return { status: res.status, ke: res.headers.get("location") };
}

async function cookieUntuk(peran: "owner" | "admin", cabangId: number | null) {
  const { buatToken, NAMA_COOKIE } = await import("../src/features/auth/token");
  return `${NAMA_COOKIE}=${await buatToken({ uid: 1, peran, cabangId } as Parameters<typeof buatToken>[0])}`;
}

test("alamat depan tanpa sesi langsung ke halaman masuk", async () => {
  assert.deepEqual(await buka("/"), { status: 307, ke: "https://stok.uji/masuk" });
});

test("alamat depan dengan sesi ke beranda peran", async () => {
  assert.equal((await buka("/", await cookieUntuk("owner", null))).ke, "https://stok.uji/dashboard");
  assert.equal((await buka("/", await cookieUntuk("admin", 1))).ke, "https://stok.uji/kasir");
});

test("halaman lain tanpa sesi tetap membawa alamat tujuan", async () => {
  assert.equal((await buka("/stok?cabang=1")).ke, "https://stok.uji/masuk?ke=%2Fstok%3Fcabang%3D1");
});
