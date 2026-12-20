import assert from "node:assert/strict";
import { it } from "node:test";
import { skemaLog } from "../src/features/log/skema";

const tanggal = { dari: "2026-12-01", sampai: "2026-12-20" };

it("menerima kelompok dan kode tunggal serta potongan jalur galat HTTP", () => {
  for (const status of ["4xx", "5xx", "400", "429", "502", "599"]) {
    const hasil = skemaLog.validate({ ...tanggal, status, jalur: " transaksi/:id " });
    assert.equal(hasil.error, undefined);
    assert.equal(hasil.value.status, status);
    assert.equal(hasil.value.jalur, "transaksi/:id");
  }
  const biasa = skemaLog.validate({ ...tanggal, aksi: "masuk", status: "", jalur: "" });
  assert.equal(biasa.error, undefined);
  assert.equal(biasa.value.status, undefined);
  assert.equal(biasa.value.jalur, undefined);
});

it("menolak status di luar galat, jalur dengan kueri dan aktivitas yang bertentangan", () => {
  for (const masukan of [
    ...["3xx", "399", "600", "50", "5x2", "502.0"].map((status) => ({ status })),
    { jalur: "/api?nama=tes" }, { jalur: "/api#isi" }, { jalur: "a".repeat(201) },
    { aksi: "masuk", status: "502" }, { aksi: "masuk", jalur: "log" },
  ]) assert.ok(skemaLog.validate({ ...tanggal, ...masukan }).error);
});
