"use client";

import { useEffect, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { rupiah, tanggal, tanggalPendek, waktu } from "@/lib/format";
import { TombolBarangMasuk } from "./tombol-barang-masuk";
import { LencanaStatus } from "./lencana-status";
import type { RincianProduk } from "./query";

type Props = { produkId: number; versi: number; terputus: boolean; onTutup: () => void };
type Muatan = { kunci: string; data: RincianProduk | null; galat: string | null };

const MUTASI_AWAL = 10;
const MUTASI_LENGKAP = 100;

export function DrawerRincian({ produkId, versi, terputus, onTutup }: Props) {
  const [batasMutasi, setBatasMutasi] = useState(MUTASI_AWAL);
  const [muatan, setMuatan] = useState<Muatan | null>(null);
  const [cobaLagi, setCobaLagi] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const kunci = `${produkId}|${versi}|${batasMutasi}|${cobaLagi}`;

  useEffect(() => {
    const batal = new AbortController();
    fetch(`/api/stok/produk/${produkId}?mutasi=${batasMutasi}`, { signal: batal.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? "Sesi berakhir, silakan masuk lagi." : "Rincian gagal dimuat.");
        return (await r.json()) as RincianProduk;
      })
      .then((data) => setMuatan({ kunci, data, galat: null }))
      .catch((e: Error) => {
        if (e.name !== "AbortError") setMuatan({ kunci, data: null, galat: e.message });
      });
    return () => batal.abort();
  }, [produkId, batasMutasi, kunci]);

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

  // Data lama tetap tampil saat memuat ulang karena siaran, supaya drawer tidak berkedip.
  const data = muatan?.data ?? null;
  const memuatPertama = !muatan || (muatan.kunci !== kunci && !data);
  const galat = muatan?.kunci === kunci ? muatan.galat : null;
  const total = data?.perCabang.reduce((n, c) => n + c.jumlah, 0) ?? 0;
  const terdepan = data?.batch.filter((b) => b.berikutnya) ?? [];

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="judul-rincian">
      <button type="button" aria-label="Tutup rincian" className="absolute inset-0 bg-backdrop" onClick={onTutup} />
      <div
        ref={panel}
        tabIndex={-1}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-xl bg-surface shadow-dialog outline-none",
          "md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-none md:shadow-drawer",
        )}
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-border-default md:hidden" />
        <div className="flex items-start gap-3 border-b border-border-default px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="judul-rincian" className="text-style-h3">
              {data?.produk.nama ?? "Rincian produk"}
            </h2>
            {data ? (
              <p className="text-style-body-s text-fg-muted">
                {data.produk.kategori} · {data.produk.kode} · total {total} pcs di dua cabang
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup rincian"
            className="grid size-9 place-items-center rounded-lg hover:bg-secondary-hover"
          >
            <Ikon nama="tutup" className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {galat ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-error-line bg-error-bg p-4 text-error-fg">
              <p className="text-style-body-m">{galat}</p>
              <Button varian="sekunder" ukuran="s" onClick={() => setCobaLagi((n) => n + 1)}>
                Coba lagi
              </Button>
            </div>
          ) : memuatPertama || !data ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-lg bg-skeleton" />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <section className="flex flex-col gap-3">
                <h3 className="text-style-h4">Stok per cabang</h3>
                <div className="grid grid-cols-2 gap-3">
                  {data.perCabang.map((c) => (
                    <div key={c.cabangId} className="flex flex-col gap-1 rounded-lg border border-border-default p-3">
                      <p className="text-[12px] text-fg-muted">{c.namaCabang}</p>
                      <p className="text-style-h3">{c.jumlah} pcs</p>
                      <p className="text-[12px] text-fg-muted">Batas minimum {c.batas}</p>
                      <LencanaStatus status={c.status} />
                    </div>
                  ))}
                </div>
              </section>

              <section className="flex flex-col gap-3">
                <h3 className="text-style-h4">Batch FIFO</h3>
                <p className="text-style-body-s text-fg-muted">
                  Penjualan berikutnya memakai batch tertua yang masih bersisa.
                  {terdepan.length
                    ? ` ${terdepan
                        .map((b) => `${b.namaCabang}: ${rupiah(b.hargaJual)} (batch ${tanggalPendek(b.tanggalMasuk)})`)
                        .join(". ")}.`
                    : " Semua batch sudah habis."}
                </p>
                {data.batch.length ? (
                  <div className="overflow-x-auto rounded-lg border border-border-default">
                    <table className="w-full border-collapse text-left">
                      <thead className="bg-surface-subtle">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-style-label-kolom text-fg-muted">Cabang dan batch</th>
                          <th scope="col" className="hidden px-3 py-2 text-style-label-kolom text-fg-muted sm:table-cell">Masuk</th>
                          <th scope="col" className="px-3 py-2 text-right text-style-label-kolom text-fg-muted">Sisa</th>
                          <th scope="col" className="px-3 py-2 text-right text-style-label-kolom text-fg-muted">Harga jual</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.batch.map((b) => (
                          <tr
                            key={b.id}
                            className={cn(
                              "border-t border-border-default first:border-t-0",
                              b.berikutnya && "bg-accent-subtle shadow-[inset_3px_0_0_var(--color-accent)]",
                            )}
                          >
                            <td className="px-3 py-2">
                              <p className="text-style-body-m-strong">{b.namaCabang}</p>
                              <p className="text-[11px] text-fg-muted">
                                B-{b.id}
                                {/* Di layar sempit kolom Masuk disembunyikan, tanggalnya pindah ke sini. */}
                                <span className="sm:hidden"> · {tanggalPendek(b.tanggalMasuk)}</span>
                                {b.berikutnya ? " · dipakai berikutnya" : b.sisa === 0 ? " · habis" : ""}
                              </p>
                            </td>
                            <td className="hidden px-3 py-2 text-style-body-s sm:table-cell">{tanggal(b.tanggalMasuk)}</td>
                            <td className="whitespace-nowrap px-3 py-2 text-right text-style-angka-tabel">
                              {b.sisa} / {b.jumlahAwal}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right text-style-angka-tabel">{rupiah(b.hargaJual)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>

              <section className="flex flex-col gap-3">
                <h3 className="text-style-h4">Riwayat mutasi</h3>
                {data.mutasi.length ? (
                  <div className="overflow-x-auto rounded-lg border border-border-default">
                    <table className="w-full border-collapse text-left">
                      <thead className="bg-surface-subtle">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-style-label-kolom text-fg-muted">Waktu dan sumber</th>
                          <th scope="col" className="px-3 py-2 text-right text-style-label-kolom text-fg-muted">Perubahan</th>
                          <th scope="col" className="px-3 py-2 text-right text-style-label-kolom text-fg-muted">Saldo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.mutasi.map((m) => (
                          <tr key={m.id} className="border-t border-border-default first:border-t-0">
                            <td className="px-3 py-2">
                              <p className="text-style-body-m-strong">{waktu(m.waktu)}</p>
                              <p className="text-[11px] text-fg-muted">
                                {m.namaCabang} · {m.sumber}
                              </p>
                            </td>
                            <td className="px-3 py-2 text-right text-style-angka-tabel">
                              {m.perubahan > 0 ? `+${m.perubahan}` : m.perubahan}
                            </td>
                            <td className="px-3 py-2 text-right text-style-angka-tabel">{m.saldo}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-style-body-s text-fg-muted">Belum ada mutasi.</p>
                )}
              </section>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-border-default px-5 py-3 sm:flex-row sm:justify-end">
          {data?.adaMutasiLain && batasMutasi < MUTASI_LENGKAP ? (
            <Button varian="sekunder" onClick={() => setBatasMutasi(MUTASI_LENGKAP)}>
              Lihat buku stok lengkap
            </Button>
          ) : null}
          <TombolBarangMasuk mati={terputus} />
        </div>
      </div>
    </div>
  );
}
