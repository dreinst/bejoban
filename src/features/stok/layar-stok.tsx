"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { IndikatorKoneksi } from "@/components/kerangka/indikator-koneksi";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { DrawerRincian } from "./drawer-rincian";
import { TombolBarangMasuk } from "./tombol-barang-masuk";
import { LencanaStatus } from "./lencana-status";
import type { DaftarStok, SaringanStok } from "./query";
import {
  jamWib,
  sambungUlang,
  useKoneksiStok,
  useSiaranStok,
  useSinkronUlang,
  type PeristiwaStokKlien,
} from "./realtime";
import type { StatusStok } from "./status";

type Props = { data: DaftarStok; saringan: SaringanStok };
type Toast = { id: number; pesan: string };

const LAMA_SOROT_MS = 4000;
const LAMA_TOAST_MS = 6000;

function urlSaringan(s: SaringanStok): string {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set("q", s.q.trim());
  if (s.kategoriId) p.set("kategori", String(s.kategoriId));
  if (s.status) p.set("status", s.status);
  if (s.hal > 1) p.set("hal", String(s.hal));
  const qs = p.toString();
  return qs ? `/stok?${qs}` : "/stok";
}

function nomorHalaman(sekarang: number, jumlah: number): (number | "...")[] {
  if (jumlah <= 7) return Array.from({ length: jumlah }, (_, i) => i + 1);
  const hasil: (number | "...")[] = [1];
  const awal = Math.max(2, sekarang - 1);
  const akhir = Math.min(jumlah - 1, sekarang + 1);
  if (awal > 2) hasil.push("...");
  for (let i = awal; i <= akhir; i++) hasil.push(i);
  if (akhir < jumlah - 1) hasil.push("...");
  hasil.push(jumlah);
  return hasil;
}

export function LayarStok({ data, saringan }: Props) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  const koneksi = useKoneksiStok();
  const terputus = koneksi.status === "terputus";
  const [kata, setKata] = useState(saringan.q);
  const [sorot, setSorot] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<Toast[]>([]);
  const [rincian, setRincian] = useState<number | null>(null);
  const [versiRincian, setVersiRincian] = useState(0);
  const [sekarang, setSekarang] = useState(() => Date.now());
  const jedaSegar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idToast = useRef(0);

  // Jam untuk "x menit lalu" di pesan koneksi.
  useEffect(() => {
    const t = setInterval(() => setSekarang(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const pindah = (s: Partial<SaringanStok>) => {
    const baru = { ...saringan, q: kata, hal: 1, ...s };
    mulai(() => router.replace(urlSaringan(baru), { scroll: false }));
  };

  // Pencarian berjalan sendiri 300 ms sesudah berhenti mengetik.
  useEffect(() => {
    if (kata === saringan.q) return;
    const t = setTimeout(() => {
      mulai(() => router.replace(urlSaringan({ ...saringan, q: kata, hal: 1 }), { scroll: false }));
    }, 300);
    return () => clearTimeout(t);
  }, [kata, saringan, router]);

  const segarkan = () => {
    if (jedaSegar.current) clearTimeout(jedaSegar.current);
    // Beberapa siaran berdekatan digabung jadi satu muat ulang.
    jedaSegar.current = setTimeout(() => router.refresh(), 150);
  };

  useSiaranStok((p: PeristiwaStokKlien) => {
    segarkan();
    if (p.produkId === rincian) setVersiRincian((v) => v + 1);
    setSorot((s) => new Set(s).add(p.produkId));
    setTimeout(
      () =>
        setSorot((s) => {
          const baru = new Set(s);
          baru.delete(p.produkId);
          return baru;
        }),
      LAMA_SOROT_MS,
    );
    const id = ++idToast.current;
    setToast((t) => [...t.slice(-2), { id, pesan: p.pesan }]);
    setTimeout(() => setToast((t) => t.filter((x) => x.id !== id)), LAMA_TOAST_MS);
  });

  // Perubahan selama terputus tidak terkirim ulang, jadi muat ulang data begitu tersambung lagi.
  useSinkronUlang(() => {
    segarkan();
    setVersiRincian((v) => v + 1);
  });

  const sinkronTeks = koneksi.sinkron
    ? `pukul ${jamWib(koneksi.sinkron)}${
        sekarang - koneksi.sinkron >= 60_000 ? ` (${Math.floor((sekarang - koneksi.sinkron) / 60_000)} menit lalu)` : ""
      }`
    : "belum pernah";

  const { cabang, halaman, kumulatif } = data;
  const adaSaringan = !!(saringan.q || saringan.kategoriId || saringan.status);

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex max-w-3xl flex-col gap-2">
          <h1 className="text-style-h1 md:text-style-display">Stok lintas cabang</h1>
          <span aria-hidden className="h-[3px] w-12 rounded-full bg-accent" />
          <div className="md:hidden">
            <IndikatorKoneksi lengkap />
          </div>
          <p className="hidden text-style-body-m text-fg-muted md:block">
            Stok {cabang.map((c) => c.nama).join(" dan ")}, diperbarui langsung tanpa memuat ulang. Jasa tidak punya
            stok, jadi tidak tampil di sini. Status mengikuti cabang yang paling kritis.
          </p>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          <IndikatorKoneksi lengkap />
          <TombolBarangMasuk mati={terputus} />
        </div>
      </header>

      {koneksi.status === "menyambung-ulang" ? (
        <div role="status" className="flex gap-3 rounded-lg border border-warning-solid bg-warning-bg p-4 text-warning-fg">
          <Ikon nama="peringatan" className="mt-0.5 size-4" />
          <div>
            <p className="text-style-body-m-strong">Menyambung ulang ke server</p>
            <p className="text-style-body-s">
              Data di bawah adalah data terakhir, sinkron {sinkronTeks}. Perubahan dari cabang lain muncul lagi setelah
              tersambung.
            </p>
          </div>
        </div>
      ) : terputus ? (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-error-line bg-error-bg p-4 text-error-fg sm:flex-row sm:items-center">
          <Ikon nama="galat" className="size-4 shrink-0 self-start sm:mt-0.5" />
          <div className="flex-1">
            <p className="text-style-body-m-strong">Koneksi real-time terputus</p>
            <p className="text-style-body-s">
              Stok terakhir sinkron {sinkronTeks}. Aksi yang mengubah stok (barang masuk, opname) dinonaktifkan sampai
              tersambung lagi.
            </p>
          </div>
          <Button varian="sekunder" ukuran="s" onClick={sambungUlang}>
            Coba lagi
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative w-full lg:max-w-sm">
          <span className="sr-only">Cari barang</span>
          <Ikon nama="cari" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            value={kata}
            onChange={(e) => setKata(e.target.value)}
            placeholder="Cari nama, ukuran, atau kode"
            className="h-11 w-full rounded-lg border border-border-input bg-surface pl-9 pr-3 text-style-body-m placeholder:text-fg-muted focus:border-border-focus focus:outline-none focus:ring-[3px] focus:ring-focus-ring"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kategori">
          {[{ id: null, nama: "Semua" }, ...data.kategori].map((k) => {
            const aktif = saringan.kategoriId === k.id;
            return (
              <button
                key={k.id ?? "semua"}
                type="button"
                aria-pressed={aktif}
                onClick={() => pindah({ kategoriId: k.id })}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-[13px] font-bold transition-colors",
                  aktif ? "border-accent bg-accent-subtle text-fg ring-2 ring-accent/30" : "border-border-default bg-surface text-fg hover:bg-hover",
                )}
              >
                {k.nama}
              </button>
            );
          })}
        </div>
        <label className="lg:ml-auto">
          <span className="sr-only">Saring status</span>
          <select
            value={saringan.status ?? ""}
            onChange={(e) => pindah({ status: (e.target.value || null) as StatusStok | null })}
            className="h-11 w-full rounded-lg border border-border-input bg-surface px-3 text-style-body-m lg:w-48"
          >
            <option value="">Semua status</option>
            <option value="habis">Stok habis</option>
            <option value="menipis">Stok menipis</option>
            <option value="aman">Stok aman</option>
          </select>
        </label>
      </div>

      {data.totalCocok === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong/30 bg-surface px-4 py-10 text-center">
          <p className="text-style-h4">Tidak ada barang yang cocok</p>
          <p className="max-w-lg text-style-body-s text-fg-muted">
            {saringan.q
              ? `Tidak ada ban, velg, oli, atau variasi dengan kata "${saringan.q}" di kedua cabang. Coba ukuran lain atau hapus filter.`
              : "Tidak ada barang dengan filter ini di kedua cabang. Coba hapus filter."}
          </p>
          {adaSaringan ? (
            <Button
              varian="sekunder"
              ukuran="s"
              onClick={() => {
                setKata("");
                mulai(() => router.replace("/stok", { scroll: false }));
              }}
            >
              Hapus pencarian
            </Button>
          ) : null}
        </div>
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity", memuat && "opacity-60")} aria-busy={memuat}>
          {/* Tabel desktop */}
          <div className="hidden overflow-x-auto rounded-lg border border-border-default bg-surface md:block">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-surface-subtle">
                <tr>
                  <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">Produk</th>
                  <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">Ukuran atau tipe</th>
                  {cabang.map((c) => (
                    <th key={c.id} scope="col" className="px-4 py-3 text-right text-style-label-kolom text-fg-muted">
                      Stok {c.nama}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right text-style-label-kolom text-fg-muted">Total</th>
                  <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">
                    <abbr title={`Batas minimum ${cabang.map((c) => c.nama).join(" · ")}`} className="no-underline">
                      Batas min.
                    </abbr>
                  </th>
                  <th scope="col" className="px-4 py-3 text-style-label-kolom text-fg-muted">Status</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {halaman.map((b) => (
                  <tr
                    key={b.produkId}
                    data-produk={b.produkId}
                    className={cn(
                      "border-t border-border-default transition-colors first:border-t-0",
                      sorot.has(b.produkId) ? "bg-accent-subtle shadow-[inset_3px_0_0_var(--color-accent)]" : "hover:bg-hover",
                    )}
                  >
                    <td className="px-4 py-3">
                      <p className="text-style-body-m-strong">{b.nama}</p>
                      <p className="text-[12px] leading-4 text-fg-muted">
                        {b.kategori} · {b.kode}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-style-body-m">{b.ukuran ?? "-"}</td>
                    {b.perCabang.map((pc) => (
                      <td
                        key={pc.cabangId}
                        className={cn("px-4 py-3 text-right text-style-angka-tabel", pc.jumlah <= 0 && "text-fg-danger")}
                      >
                        {pc.jumlah}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right text-style-angka-tabel font-bold">{b.total}</td>
                    <td className="px-4 py-3 text-style-body-m text-fg-muted">{b.perCabang.map((pc) => pc.batas).join(" · ")}</td>
                    <td className="px-4 py-3">
                      <LencanaStatus status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setRincian(b.produkId)}
                        className="rounded-md px-2 py-1 text-style-body-m-strong hover:bg-secondary-hover"
                        aria-label={`Rincian ${b.nama}`}
                      >
                        Rincian
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Daftar HP */}
          <ul className="flex flex-col overflow-hidden rounded-lg border border-border-default bg-surface md:hidden">
            {kumulatif.map((b) => (
              <li
                key={b.produkId}
                data-produk={b.produkId}
                className={cn(
                  "flex items-center gap-3 border-t border-border-default p-3 first:border-t-0",
                  sorot.has(b.produkId) && "bg-accent-subtle shadow-[inset_3px_0_0_var(--color-accent)]",
                )}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-style-body-m-strong">{b.nama}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-fg-muted">
                    <span>{b.perCabang.map((pc, i) => `${cabang[i]?.nama} ${pc.jumlah}`).join(" · ")}</span>
                    <LencanaStatus status={b.status} />
                  </div>
                </div>
                <Button varian="sekunder" ukuran="s" className="h-11" onClick={() => setRincian(b.produkId)} aria-label={`Rincian ${b.nama}`}>
                  Rincian
                </Button>
              </li>
            ))}
          </ul>
          {kumulatif.length < data.totalCocok ? (
            <Button varian="sekunder" className="h-12 md:hidden" onClick={() => pindah({ q: saringan.q, hal: saringan.hal + 1 })}>
              Muat {Math.min(20, data.totalCocok - kumulatif.length)} barang lagi
            </Button>
          ) : null}

          <div className="hidden items-center justify-between gap-4 md:flex">
            <p className="text-style-body-s text-fg-muted">
              Menampilkan {halaman.length} dari {data.totalCocok} barang di kedua cabang
            </p>
            {data.jumlahHalaman > 1 ? (
              <nav className="flex items-center gap-2" aria-label="Halaman">
                <Button
                  varian="sekunder"
                  ukuran="s"
                  disabled={saringan.hal <= 1}
                  onClick={() => pindah({ q: saringan.q, hal: saringan.hal - 1 })}
                >
                  <Ikon nama="panah-kiri" />
                  Sebelumnya
                </Button>
                {nomorHalaman(saringan.hal, data.jumlahHalaman).map((n, i) =>
                  n === "..." ? (
                    <span key={`t${i}`} className="px-1 text-fg-muted">
                      ...
                    </span>
                  ) : (
                    <button
                      key={n}
                      type="button"
                      aria-current={n === saringan.hal ? "page" : undefined}
                      onClick={() => pindah({ q: saringan.q, hal: n })}
                      className={cn(
                        "grid size-9 place-items-center rounded-lg text-style-body-m-strong",
                        n === saringan.hal ? "bg-accent text-on-accent" : "hover:bg-secondary-hover",
                      )}
                    >
                      {n}
                    </button>
                  ),
                )}
                <Button
                  varian="sekunder"
                  ukuran="s"
                  disabled={saringan.hal >= data.jumlahHalaman}
                  onClick={() => pindah({ q: saringan.q, hal: saringan.hal + 1 })}
                >
                  Berikutnya
                  <Ikon nama="panah-kanan" />
                </Button>
              </nav>
            ) : null}
          </div>
        </div>
      )}

      {rincian !== null ? (
        <DrawerRincian produkId={rincian} versi={versiRincian} terputus={terputus} onTutup={() => setRincian(null)} />
      ) : null}

      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[35] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {toast.map((t) => (
          <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border-default bg-surface p-3 shadow-melayang">
            <Ikon nama="info" className="mt-0.5 size-4" />
            <p className="flex-1 text-style-body-s">{t.pesan}</p>
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              onClick={() => setToast((x) => x.filter((y) => y.id !== t.id))}
              className="grid size-6 place-items-center rounded hover:bg-secondary-hover"
            >
              <Ikon nama="tutup" className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
