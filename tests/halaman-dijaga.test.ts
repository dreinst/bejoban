// Setiap halaman di src/app/(aplikasi) wajib dibungkus <Dijaga jalur="..."> dengan alamatnya sendiri,
// dan alamat itu wajib terdaftar di daftarHalaman. Tes ini mencegah halaman baru lupa dijaga di server.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it } from "node:test";
import { cariHalaman } from "../src/features/auth/peran";

const AKAR = join(import.meta.dirname, "..", "src", "app", "(aplikasi)");

function cariHalamanBerkas(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) return cariHalamanBerkas(p);
    return nama === "page.tsx" ? [p] : [];
  });
}

describe("penjaga halaman", () => {
  const berkas = cariHalamanBerkas(AKAR);

  it("ada halaman yang diperiksa", () => {
    assert.ok(berkas.length >= 10);
  });

  for (const b of berkas) {
    const segmen = relative(AKAR, b).split(sep).slice(0, -1).filter((s) => !s.startsWith("("));
    const jalur = `/${segmen.join("/")}`;
    it(`${jalur} memakai Dijaga dengan alamatnya sendiri`, () => {
      const isi = readFileSync(b, "utf8");
      // Escape semua karakter khusus regex, termasuk [ ] pada segmen dinamis seperti /produk/[id].
      assert.match(isi, new RegExp(`<Dijaga[^>]*jalur="${jalur.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")}"`));
      assert.ok(cariHalaman(jalur), `${jalur} belum terdaftar di daftarHalaman`);
    });
  }
});
