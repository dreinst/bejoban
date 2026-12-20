"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { angka, tanggal, tanggalPendek } from "@/lib/format";
import type { StatusRekomendasi } from "@/generated/prisma/browser";
import { toast } from "@/components/ui/toast";
import { perbaruiDariOwner, ubahStatusRekomendasi } from "./aksi";
import { GrafikProyeksi, LegendaGrafik } from "./grafik";
import { LABEL_PRIORITAS, prediksiSelamaLeadTime, saranPesan, selisihHari, type Prioritas } from "./hitung";
import type { BarisRekomendasi, DataForecast, Rentang, SaringanForecast } from "./query";

type DataSiap = Extract<DataForecast, { siap: true }>;

const LABEL_STATUS: Record<StatusRekomendasi, string> = {
  baru: "Baru",
  diketahui: "Sudah diketahui",
  dipesan: "Sudah dipesan",
  diabaikan: "Diabaikan",
};

const tgl = (iso: string) => `${iso}T05:00:00Z`;

function urlSaringan(s: SaringanForecast): string {
  const p = new URLSearchParams();
  if (s.produkId) p.set("produk", String(s.produkId));
  if (s.cabangId) p.set("cabang", String(s.cabangId));
  if (s.rentang !== 8) p.set("rentang", String(s.rentang));
  const qs = p.toString();
  return qs ? `/forecasting?${qs}` : "/forecasting";
}

function batasPesan(r: Pick<BarisRekomendasi, "saranJumlah" | "saranTanggal">, hariIni: string): string {
  if (r.saranJumlah <= 0) return "Belum perlu";
  const sisa = selisihHari(hariIni, r.saranTanggal);
  if (sisa === 0) return `Hari ini, ${tanggalPendek(tgl(r.saranTanggal))}`;
  if (sisa < 0) return `Terlambat sejak ${tanggalPendek(tgl(r.saranTanggal))}`;
  return tanggal(tgl(r.saranTanggal));
}

function LencanaPrioritas({ p }: { p: Prioritas }) {
  const nada = p === "tinggi" ? "gelap" : p === "sedang" ? "garis" : "netral";
  return <Badge nada={nada}>{LABEL_PRIORITAS[p]}</Badge>;
}

export function TombolPerbarui() {
  const [memuat, mulai] = useTransition();

  function perbarui() {
    mulai(async () => {
      try {
        const hasil = await perbaruiDariOwner();
        if (!hasil.ok) {
          toast.add({ type: "error", title: "Prediksi gagal diperbarui", description: hasil.pesan });
          return;
        }
        const catatan = hasil.jumlahKodeDilewati ? ` ${hasil.jumlahKodeDilewati} kode dilewati.` : "";
        toast.add({ type: "success", title: "Prediksi diperbarui", description: `Versi ${hasil.versi}.${catatan}` });
      } catch {
        toast.add({ type: "error", title: "Koneksi terputus", description: "Muat ulang halaman untuk melihat hasil terakhir." });
      }
    });
  }

  return (
    <Button type="button" memuat={memuat} onClick={perbarui}>
      {memuat ? "Memperbarui..." : "Perbarui prediksi"}
    </Button>
  );
}

export function JudulForecasting({ contoh, aksi }: { contoh?: boolean; aksi?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <div className="flex max-w-3xl flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-style-h1 md:text-style-display">Forecasting dan restock</h1>
          {contoh ? <Badge nada="peringatan">Data contoh</Badge> : null}
        </div>
        <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
        <p className="text-style-body-m text-fg-muted">
          Prediksi penjualan mingguan dari model tim DS dan AE, diperbarui setiap Senin. Saran pesan = prediksi selama
          lead time + safety stock - stok sekarang.
        </p>
      </div>
      {aksi}
    </header>
  );
}

export function LayarForecasting({ data, saringan }: { data: DataSiap; saringan: SaringanForecast }) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  const [terpilih, setTerpilih] = useState<number | null>(null);
  const pindah = (s: Partial<SaringanForecast>) =>
    mulai(() => router.replace(urlSaringan({ ...saringan, produkId: data.produkTerpilih?.id ?? null, ...s }), { scroll: false }));
  const rinci = data.rekomendasi.find((r) => r.id === terpilih) ?? null;
  const namaCabangTerpilih = data.cabang.find((c) => c.id === saringan.cabangId)?.nama;
  const { model, ringkas } = data;

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <JudulForecasting
        contoh={model.contoh}
        aksi={
          <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col md:items-end xl:flex-row">
            <TombolPerbarui />
            <a
              href={`/api/forecasting/csv${saringan.cabangId ? `?cabang=${saringan.cabangId}` : ""}`}
              className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-border-strong bg-surface px-4 text-style-label-tombol hover:bg-secondary-hover"
            >
              <Ikon nama="unduh" />
              Ekspor CSV
            </a>
          </div>
        }
      />

      {model.contoh ? (
        <p className="rounded-md border border-warning-line bg-warning-bg px-3 py-2 text-style-body-s text-warning-fg">
          Angka di halaman ini adalah DATA CONTOH dari seed, bukan hasil model DS dan AE. {model.catatan ?? ""}
        </p>
      ) : null}

      {model.basi ? (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-error-line bg-error-bg p-4 text-error-fg sm:flex-row sm:items-center">
          <Ikon nama="galat" className="size-4 shrink-0 self-start sm:mt-0.5" />
          <div className="flex-1">
            <p className="text-style-body-m-strong">Hasil prediksi belum diperbarui</p>
            <p className="text-style-body-s">
              Prediksi terakhir diperbarui pada {tanggal(model.diperbarui)}. Grafik dan rekomendasi di bawah
              adalah hasil terakhir. Dashboard, kasir, dan stok tetap berjalan normal.
            </p>
          </div>
          <Button varian="sekunder" ukuran="s" onClick={() => mulai(() => router.refresh())}>
            Coba lagi
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <label className="flex flex-col gap-1 md:w-80">
          <span className="text-style-label-kolom text-fg-label">Produk</span>
          <select
            value={data.produkTerpilih?.id ?? ""}
            onChange={(e) => pindah({ produkId: Number(e.target.value) || null })}
            className="h-11 rounded-lg border border-border-input bg-surface px-3 text-style-body-m"
          >
            {data.produkPilihan.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 md:w-56">
          <span className="text-style-label-kolom text-fg-label">Cabang</span>
          <select
            value={saringan.cabangId ?? ""}
            onChange={(e) => pindah({ cabangId: Number(e.target.value) || null })}
            className="h-11 rounded-lg border border-border-input bg-surface px-3 text-style-body-m"
          >
            <option value="">Semua cabang</option>
            {data.cabang.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nama}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-style-label-kolom text-fg-label">Rentang</span>
          <div className="flex gap-2" role="group" aria-label="Rentang">
            {([4, 8, 12] as Rentang[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={saringan.rentang === r}
                onClick={() => pindah({ rentang: r })}
                className={cn(
                  "h-11 rounded-full border px-4 text-[13px] font-bold",
                  saringan.rentang === r ? "border-accent bg-accent-subtle ring-2 ring-accent/30" : "border-border-default bg-surface hover:bg-hover",
                )}
              >
                {r} minggu
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={cn("flex flex-col gap-6 transition-opacity", memuat && "opacity-60")} aria-busy={memuat}>
        <section className="grid gap-4 md:grid-cols-3" aria-label="Ringkasan">
          <div className="flex flex-col gap-1 rounded-lg border border-border-default border-l-4 border-l-accent bg-surface p-5 shadow-kartu">
            <p className="text-style-angka-kpi">{ringkas.perluRestock}</p>
            <p className="text-style-body-m-strong">Produk perlu restock</p>
            <p className="text-style-body-s text-fg-muted">
              {ringkas.prioritasTinggi ? `${ringkas.prioritasTinggi} prioritas tinggi, pesan hari ini` : "Tidak ada yang mendesak"}
            </p>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-border-default bg-surface p-5 shadow-kartu">
            <p className="text-style-angka-kpi">{ringkas.habisTerdekat ? tanggal(tgl(ringkas.habisTerdekat.tanggal)) : "-"}</p>
            <p className="text-style-body-m-strong">Perkiraan habis terdekat</p>
            <p className="text-style-body-s text-fg-muted">
              {ringkas.habisTerdekat
                ? `${ringkas.habisTerdekat.nama}, ${ringkas.habisTerdekat.namaCabang} (stok ${ringkas.habisTerdekat.stok})`
                : "Tidak ada produk yang diperkirakan habis dalam 4 minggu"}
            </p>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-border-default bg-surface p-5 shadow-kartu">
            <p className="text-style-angka-kpi">{model.wape !== null ? `${angka(model.wape, 1)}%` : "-"}</p>
            <p className="text-style-body-m-strong">Akurasi model (WAPE)</p>
            <p className="text-style-body-s text-fg-muted wrap-anywhere">
              {[
                `Versi ${model.versi}`,
                model.mape !== null ? `MAPE ${angka(model.mape, 1)}%` : null,
                `model dilatih ${tanggal(model.dilatihPada)}`,
                model.lebihBaik !== null
                  ? `${Math.abs(model.lebihBaik)}% ${model.lebihBaik >= 0 ? "lebih baik" : "lebih buruk"} dari rata-rata bergerak`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 shadow-kartu md:p-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-style-h3">Proyeksi penjualan mingguan</h2>
              <p className="text-style-body-s text-fg-muted">
                {data.produkTerpilih?.nama ?? "Belum ada produk"} · {namaCabangTerpilih ?? "semua cabang"} · pcs per minggu
              </p>
            </div>
            <LegendaGrafik />
          </div>
          <GrafikProyeksi deret={data.deret} musim={data.musim} hariIni={data.hariIni} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-style-h3">Rekomendasi restock per cabang</h2>
          {data.rekomendasi.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong/30 bg-surface p-6 text-center text-style-body-s text-fg-muted">
              Model terbaru belum menghasilkan rekomendasi untuk pilihan ini.
            </p>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-border-default bg-surface md:block">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead className="bg-surface-subtle">
                    <tr>
                      {["Produk", "Cabang"].map((k) => (
                        <th key={k} scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">{k}</th>
                      ))}
                      {["Stok sekarang", "Prediksi 4 minggu", "Saran pesan"].map((k) => (
                        <th key={k} scope="col" className="px-4 py-3 text-right text-style-label-kolom text-fg-muted">{k}</th>
                      ))}
                      <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">Pesan paling lambat</th>
                      <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">Prioritas</th>
                      <th scope="col" className="px-4 py-3"><span className="sr-only">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rekomendasi.map((r) => (
                      <tr key={r.id} className={cn("border-t border-border-default first:border-t-0 hover:bg-hover", r.id === terpilih && "bg-accent-subtle")}>
                        <td className="px-4 py-3">
                          <p className="text-style-body-m-strong">{r.nama}</p>
                          <p className="text-[12px] text-fg-muted">
                            {r.kategori}
                            {r.ukuran ? ` · ${r.ukuran}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-style-body-m-strong">{r.namaCabang}</td>
                        <td className={cn("px-4 py-3 text-right text-style-angka-tabel", r.stok <= 0 && "text-fg-danger")}>{r.stok}</td>
                        <td className="px-4 py-3 text-right text-style-angka-tabel">{r.prediksiKebutuhan}</td>
                        <td className="px-4 py-3 text-right text-style-angka-tabel font-bold">{r.saranJumlah > 0 ? `${r.saranJumlah} pcs` : "-"}</td>
                        <td className={cn("px-4 py-3 text-style-body-m", r.saranJumlah <= 0 && "text-fg-muted")}>{batasPesan(r, data.hariIni)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <LencanaPrioritas p={r.prioritas} />
                            {r.status !== "baru" ? <span className="text-[11px] text-fg-muted">{LABEL_STATUS[r.status]}</span> : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setTerpilih(r.id)}
                            aria-label={`Rincian ${r.nama} di ${r.namaCabang}`}
                            className="rounded-md px-2 py-1 text-style-body-m-strong hover:bg-secondary-hover"
                          >
                            Rincian
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col overflow-hidden rounded-lg border border-border-default bg-surface md:hidden">
                {data.rekomendasi.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 border-t border-border-default p-3 first:border-t-0">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="text-style-body-m-strong">{r.nama}</p>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-fg-muted">
                        <span>
                          {r.namaCabang} · stok {r.stok} · pesan {r.saranJumlah}
                        </span>
                        <LencanaPrioritas p={r.prioritas} />
                        {r.status !== "baru" ? <span>{LABEL_STATUS[r.status]}</span> : null}
                      </div>
                    </div>
                    <Button varian="sekunder" ukuran="s" className="h-11" onClick={() => setTerpilih(r.id)} aria-label={`Rincian ${r.nama} di ${r.namaCabang}`}>
                      Rincian
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {rinci ? <DrawerRekomendasi r={rinci} hariIni={data.hariIni} onTutup={() => setTerpilih(null)} /> : null}
    </main>
  );
}

function DrawerRekomendasi({ r, hariIni, onTutup }: { r: BarisRekomendasi; hariIni: string; onTutup: () => void }) {
  const router = useRouter();
  const [proses, mulai] = useTransition();
  const [pesan, setPesan] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sebelumnya = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    document.addEventListener("keydown", tekan);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tekan);
      document.body.style.overflow = "";
      sebelumnya?.focus();
    };
  }, [onTutup]);

  const ubah = (status: StatusRekomendasi) =>
    mulai(async () => {
      const hasil = await ubahStatusRekomendasi(r.id, status);
      if (!hasil.ok) {
        setPesan(hasil.pesan);
        return;
      }
      setPesan(null);
      router.refresh();
    });

  const lajuMingguIni = r.prediksi4[0] ?? null;
  const prediksiLead = lajuMingguIni !== null && r.leadTimeHari !== null ? prediksiSelamaLeadTime(lajuMingguIni, r.leadTimeHari) : null;
  const hitungUlang = prediksiLead !== null && r.safetyStock !== null ? saranPesan(prediksiLead, r.safetyStock, r.stok) : null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="judul-rekomendasi">
      <button type="button" aria-label="Tutup rincian" className="absolute inset-0 bg-backdrop" onClick={onTutup} />
      <div
        ref={panel}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-xl bg-surface shadow-dialog outline-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-none md:shadow-drawer"
      >
        <div className="flex items-start gap-3 border-b border-border-default px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="judul-rekomendasi" className="text-style-h3">{r.nama}</h2>
            <p className="flex flex-wrap items-center gap-2 text-style-body-s text-fg-muted">
              {r.namaCabang} · rekomendasi {tanggal(r.dibuat)}
              <Badge nada="netral">{LABEL_STATUS[r.status]}</Badge>
            </p>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup rincian" className="grid size-9 place-items-center rounded-lg hover:bg-secondary-hover">
            <Ikon nama="tutup" className="size-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-border-default p-3">
              <p className="text-[12px] text-fg-muted">Stok sekarang</p>
              <p className="text-style-h3">{r.stok} pcs</p>
              <p className="text-[12px] text-fg-muted">Batas minimum {r.batas}</p>
            </div>
            <div className="rounded-lg border border-border-default p-3">
              <p className="text-[12px] text-fg-muted">Prediksi 4 minggu</p>
              <p className="text-style-h3">{r.prediksiKebutuhan} pcs</p>
              <p className="text-[12px] text-fg-muted">{r.prediksi4.length ? `${r.prediksi4.join(", ")} per minggu` : "Rincian mingguan belum ada"}</p>
            </div>
            <div className="rounded-lg border border-border-default p-3">
              <p className="text-[12px] text-fg-muted">Saran pesan</p>
              <p className="text-style-h3">{r.saranJumlah > 0 ? `${r.saranJumlah} pcs` : "-"}</p>
              <p className="text-[12px] text-fg-muted">Status: {LABEL_STATUS[r.status].toLowerCase()}</p>
            </div>
            <div className="rounded-lg border border-border-default p-3">
              <p className="text-[12px] text-fg-muted">Pesan paling lambat</p>
              <p className="text-style-h3">{batasPesan(r, hariIni).replace(/, .*$/, "")}</p>
              <p className="text-[12px] text-fg-muted">
                {r.perkiraanHabis ? `Perkiraan habis ${tanggal(tgl(r.perkiraanHabis))}` : "Belum diperkirakan habis"}
              </p>
            </div>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-style-h4">Dasar hitung</h3>
            <dl className="flex flex-col text-style-body-s">
              {[
                ["Rata-rata 4 minggu terakhir", r.rataMingguan !== null ? `${angka(r.rataMingguan, 1)} pcs per minggu` : "-"],
                ["Prediksi minggu ini (selama lead time)", prediksiLead !== null ? `${prediksiLead} pcs` : "-"],
                ["Lead time pemasok", r.leadTimeHari !== null ? `${r.leadTimeHari} hari` : "-"],
                ["Safety stock", r.safetyStock !== null ? `${r.safetyStock} pcs` : "-"],
                [
                  "Saran pesan dengan stok sekarang",
                  prediksiLead !== null && r.safetyStock !== null ? `${prediksiLead} + ${r.safetyStock} - ${r.stok} = ${hitungUlang} pcs` : "-",
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-t border-border-default py-2 first:border-t-0">
                  <dt className="text-fg-muted">{k}</dt>
                  <dd className="text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="flex flex-col gap-2 rounded-lg border border-dashed border-border-strong/40 bg-surface-subtle p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Ikon nama="info" />
              <h3 className="text-style-body-m-strong">Penjelasan AI</h3>
              {/* Label hanya untuk kalimat Gemini. Templat angka dan data lama tanpa sumber tidak diberi label. */}
              {r.penjelasanSumber === "gemini" ? <Badge nada="garis">Dibuat otomatis oleh AI</Badge> : null}
            </div>
            <p className="text-style-body-m">
              {r.penjelasanAi ?? "Belum ada penjelasan untuk rekomendasi ini."}
            </p>
            {r.penjelasanAi ? (
              <p className="text-[11px] text-fg-muted">
                Ini saran, bukan keputusan. Cek lagi angka di atas sebelum memesan.
              </p>
            ) : null}
          </section>
        </div>

        {/* Drawer hanya 460 px, jadi tombol utama selebar drawer dan dua tombol lain berbagi baris kedua. */}
        <div className="grid grid-cols-2 gap-2 border-t border-border-default px-5 py-3">
          {pesan ? (
            <p role="alert" className="col-span-2 rounded-md border border-error-line bg-error-bg p-3 text-style-body-s text-error-fg">
              {pesan}
            </p>
          ) : null}
          <Button memuat={proses} disabled={r.status === "dipesan"} onClick={() => ubah("dipesan")} className="col-span-2 whitespace-nowrap">
            {proses ? null : <Ikon nama="centang" />}
            Tandai sudah dipesan
          </Button>
          <Button varian="ghost" disabled={proses || r.status === "diabaikan"} onClick={() => ubah("diabaikan")} className="whitespace-nowrap">
            Abaikan
          </Button>
          <Button varian="sekunder" disabled={proses || r.status === "diketahui"} onClick={() => ubah("diketahui")} className="whitespace-nowrap">
            Tandai sudah diketahui
          </Button>
        </div>
      </div>
    </div>
  );
}
