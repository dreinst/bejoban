import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buatKunciTransaksi } from "../src/features/kasir/kunci-transaksi";
import { skemaTransaksi } from "../src/features/kasir/skema";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("kunci transaksi kasir", () => {
  it("membuat UUID v4 ketika randomUUID tersedia", () => {
    assert.match(buatKunciTransaksi(), UUID_V4);
  });

  it("tetap menghasilkan kunci unik yang diterima API tanpa randomUUID, seperti HTTP IP lokal", (t) => {
    const deskriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto")!;
    // Tetap memakai sumber acak Web Crypto asli; hanya kemampuan randomUUID yang tidak tersedia.
    const getRandomValues = crypto.getRandomValues.bind(crypto);
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues } });
    t.after(() => Object.defineProperty(globalThis, "crypto", deskriptor));

    const kunci = new Set<string>();
    assert.doesNotThrow(() => {
      for (let i = 0; i < 100; i++) {
        const idempotencyKey = buatKunciTransaksi();
        assert.match(idempotencyKey, UUID_V4);
        assert.equal(skemaTransaksi.validate({ idempotencyKey, metodeBayar: "tunai", perkiraanTotal: "100000", baris: [{ produkId: 1, jumlah: 1 }] }).error, undefined);
        kunci.add(idempotencyKey);
      }
    });
    assert.equal(kunci.size, 100);
  });
});
