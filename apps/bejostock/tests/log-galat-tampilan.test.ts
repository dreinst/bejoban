import assert from "node:assert/strict";
import { it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DetailGalatHttp } from "../src/features/log/galat-http";
import { LayarLog } from "../src/features/log/komponen/layar-log";
import { rincianGalatHttp } from "../src/features/log/format";

const input = {
  dari: "2026-12-01", sampai: "2026-12-20", penggunaId: "", aksi: "galat_http",
  status: "5xx", jalur: "forecasting",
};

function tampil(status: number) {
  const galatHttp: DetailGalatHttp = {
    status, kode: "GALAT", metode: "POST", jalur: "/api/forecasting/perbarui",
    pesan: "Layanan AI tidak menjawab.", hulu: "layanan-ai", durasiMs: 0,
    jumlah: 3, idPermintaan: "a01e6abc-7966-423b-8a53-e039f036f4fe", cabangId: null,
  };
  return renderToStaticMarkup(createElement(LayarLog, {
    input, pilihan: { aksi: ["galat_http"], pengguna: [] }, galat: null,
    daftar: {
      meta: { halaman: 1, total: 21, per: 20 },
      baris: [{
        id: 1, waktu: "2026-12-04T01:00:00Z", pengguna: null, aksi: "galat_http", entitas: "http",
        galatHttp, rincian: rincianGalatHttp(galatHttp),
      }],
    },
  }));
}

it("menampilkan pengguna anonim, lencana per kelompok, jalur, jumlah, hulu dan durasi nol", () => {
  const html = tampil(502);
  for (const teks of ["Tidak login", "Galat HTTP", "HTTP 502", "3 kali", "Layanan AI", "0 ms",
    "POST /api/forecasting/perbarui", "bg-error-bg"]) assert.ok(html.includes(teks), teks);
  assert.match(tampil(401), /bg-warning-bg/);
});

it("menawarkan saringan dan mempertahankannya di halaman berikutnya", () => {
  const html = tampil(502);
  assert.match(html, /name="status"/);
  assert.match(html, /name="jalur"/);
  assert.match(html, /value="4xx"/);
  assert.match(html, /value="5xx"/);
  const tautan = html.match(/href="(\/log\?[^"]+)"/)?.[1];
  assert.ok(tautan);
  const hasil = new URL(tautan.replaceAll("&amp;", "&"), "http://localhost").searchParams;
  assert.equal(hasil.get("halaman"), "2");
  for (const [nama, nilai] of Object.entries(input)) if (nilai) assert.equal(hasil.get(nama), nilai);
});
