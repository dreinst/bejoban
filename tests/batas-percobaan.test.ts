import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JENDELA_MS, KUNCI_MS, PembatasPercobaan } from "../src/features/auth/batas-percobaan";

describe("batas percobaan masuk", () => {
  it("5 kali salah dalam 15 menit mengunci 5 menit", () => {
    let t = 0;
    const p = new PembatasPercobaan(() => t);
    for (let i = 1; i <= 4; i++) assert.deepEqual(p.gagal("adminbatu"), { sisa: 5 - i, kunciSampai: null });
    assert.deepEqual(p.gagal("adminbatu"), { sisa: 0, kunciSampai: KUNCI_MS });
    assert.equal(p.terkunciSampai("adminbatu"), KUNCI_MS);
    t = KUNCI_MS - 1;
    assert.equal(p.terkunciSampai("adminbatu"), KUNCI_MS);
    t = KUNCI_MS;
    assert.equal(p.terkunciSampai("adminbatu"), null);
  });

  it("kegagalan lebih tua dari 15 menit tidak dihitung", () => {
    let t = 0;
    const p = new PembatasPercobaan(() => t);
    for (let i = 0; i < 4; i++) p.gagal("x");
    t = JENDELA_MS + 1;
    assert.deepEqual(p.gagal("x"), { sisa: 4, kunciSampai: null });
  });

  it("masuk berhasil menghapus hitungan, username lain terpisah", () => {
    const p = new PembatasPercobaan(() => 0);
    for (let i = 0; i < 4; i++) p.gagal("a");
    p.berhasil("a");
    assert.equal(p.gagal("a").sisa, 4);
    assert.equal(p.gagal("b").sisa, 4);
  });
});
