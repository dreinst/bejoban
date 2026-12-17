"use client";

import { ArrowLeftIcon, ArrowRightIcon, InfoIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { tanggal } from "@/lib/format";
import { pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB } from "@/lib/waktu";
import { useDetailPengajuan, useSegarkanPengajuanRealtime } from "../hooks";
import type { PengajuanDetailDto, StatusPengajuan } from "../tipe";
import { ChipSelisih } from "./chip-selisih";
import { DialogKeputusan } from "./dialog-keputusan";
import { LABEL_STATUS, LABEL_TIPE, VARIAN_STATUS } from "./label";

const KELAS_KARTU = "flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 md:p-5";

/** Label di kiri dan nilai di kanan, juga di HP, supaya daftar tidak memanjang ke bawah. */
function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-style-body-s text-fg-muted">{label}</dt>
      <dd className="text-right text-style-body-m-strong">{children}</dd>
    </div>
  );
}

function JudulBagian({ children }: { children: ReactNode }) {
  return <h2 className="text-style-h3">{children}</h2>;
}

/** Teks bebas (alasan, catatan owner) dibedakan dari data dengan garis di kiri. */
function Kutipan({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-style-body-s text-fg-muted">{label}</span>
      <blockquote className="whitespace-pre-line rounded-md border-l-4 border-accent bg-surface-subtle px-3 py-2 text-style-body-m">
        {children}
      </blockquote>
    </div>
  );
}

function teksMargin(persen: number | null | undefined): string {
  if (persen === null || persen === undefined) return "-";
  return `${persen.toLocaleString("id-ID")}%`;
}

/** Setelah disetujui harga baru sudah berlaku, jadi "sekarang" tidak lagi tepat untuk harga lama. */
const LABEL_HARGA: Record<StatusPengajuan, { lama: string; baru: string }> = {
  menunggu: { lama: "Harga sekarang", baru: "Harga diajukan" },
  disetujui: { lama: "Harga lama", baru: "Harga baru" },
  ditolak: { lama: "Harga tetap", baru: "Harga ditolak" },
};

/** Panah hanya di layar lebar; di HP kedua kotak berdampingan tanpa panah supaya angkanya tidak terpotong. */
function HargaBerdampingan({ p }: { p: PengajuanDetailDto }) {
  const label = LABEL_HARGA[p.status];
  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3">
      <div className="flex flex-col gap-1 rounded-md bg-surface-subtle p-3">
        <span className="text-style-body-s text-fg-muted">{label.lama}</span>
        <span className="text-style-h3 whitespace-nowrap text-fg-muted">{formatRupiah(p.hargaLama)}</span>
      </div>
      <ArrowRightIcon aria-label="menjadi" className="size-5 text-fg-muted max-sm:hidden" />
      <div className="flex flex-col gap-1 rounded-md border border-accent-line bg-accent-subtle p-3">
        <span className="text-style-body-s text-fg-muted">{label.baru}</span>
        <span className="text-style-h3 whitespace-nowrap sm:text-lg sm:leading-[26px]">{formatRupiah(p.hargaBaru)}</span>
      </div>
    </div>
  );
}

/** Margin hanya dikirim server untuk owner (aturan bisnis 4), jadi admin tidak pernah melihat barisnya. */
function KartuHarga({ p, sudahOwner }: { p: PengajuanDetailDto; sudahOwner: boolean }) {
  return (
    <section className={KELAS_KARTU}>
      <JudulBagian>Perubahan harga</JudulBagian>
      <HargaBerdampingan p={p} />
      <div className="flex flex-wrap items-center gap-2">
        <ChipSelisih hargaLama={p.hargaLama} hargaBaru={p.hargaBaru} denganRupiah />
        {sudahOwner ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-surface-subtle px-2 py-0.5 text-style-body-m">
            Margin {teksMargin(p.marginLamaPersen)} → <span className="font-bold">{teksMargin(p.marginBaruPersen)}</span>
          </span>
        ) : null}
      </div>
      <dl className="divide-y divide-border-default border-t border-border-default">
        <Baris label="Cabang">{p.cabang.nama}</Baris>
        <Baris label="Tanggal masuk batch">{tanggal(p.batch.tanggalMasuk)}</Baris>
        <Baris label="Sisa stok batch">{p.batch.sisa} pcs</Baris>
        <Baris label="Harga beli batch">{formatRupiah(p.batch.hargaBeli)}</Baris>
        {p.batch.hargaJualSekarang === p.hargaLama ? null : (
          <Baris label="Harga jual batch saat ini">{formatRupiah(p.batch.hargaJualSekarang)}</Baris>
        )}
      </dl>
    </section>
  );
}

function KartuPengajuan({ p }: { p: PengajuanDetailDto }) {
  return (
    <section className={KELAS_KARTU}>
      <JudulBagian>Pengajuan</JudulBagian>
      <dl className="divide-y divide-border-default">
        <Baris label="Tipe">{LABEL_TIPE[p.tipe]}</Baris>
        <Baris label="Diajukan oleh">{p.pengaju.username}</Baris>
        <Baris label="Waktu">{formatWaktuWIB(p.dibuat)}</Baris>
      </dl>
      <Kutipan label="Alasan">{p.alasan}</Kutipan>
      {p.diputuskan ? (
        <div className="flex flex-col gap-3 border-t border-border-default pt-4">
          <JudulBagian>Keputusan owner</JudulBagian>
          <dl className="divide-y divide-border-default">
            <Baris label="Diputuskan oleh">{p.penyetuju?.username ?? "-"}</Baris>
            <Baris label="Waktu">{formatWaktuWIB(p.diputuskan)}</Baris>
          </dl>
          {p.catatanKeputusan ? <Kutipan label="Catatan owner">{p.catatanKeputusan}</Kutipan> : null}
        </div>
      ) : null}
    </section>
  );
}

function Info({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 rounded-md bg-surface-subtle px-3 py-2 text-style-body-s text-fg-muted">
      <InfoIcon aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}

function Aksi({ p, sudahOwner }: { p: PengajuanDetailDto; sudahOwner: boolean }) {
  if (p.status !== "menunggu") return <Info>Pengajuan ini sudah diputuskan dan hanya bisa dibaca.</Info>;
  if (!sudahOwner) return <Info>Menunggu keputusan owner. Selama menunggu, harga lama tetap dipakai.</Info>;
  return <DialogKeputusan p={p} />;
}

/** Tautan kembali berupa teks berpanah di atas judul, supaya tidak dikira tombol aksi. */
function TautanKembali({ sudahOwner }: { sudahOwner: boolean }) {
  return (
    <Link
      href="/harga"
      className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 h-11 self-start text-fg-muted md:h-9" })}
    >
      <ArrowLeftIcon aria-hidden />
      {sudahOwner ? "Persetujuan harga" : "Pengajuan harga"}
    </Link>
  );
}

function Bingkai({ children }: { children: ReactNode }) {
  return <main className="flex flex-col gap-4 p-4 md:p-8">{children}</main>;
}

/** Owner memutuskan di sini setelah melihat margin; admin melihat status pengajuan cabangnya. */
export function LayarDetailPengajuan({ id, peran }: { id: number; peran: Peran }) {
  useSegarkanPengajuanRealtime();
  const detail = useDetailPengajuan(id);
  const sudahOwner = peran === "owner";

  if (detail.isPending) {
    return (
      <Bingkai>
        <KeadaanMemuat teks="Memuat pengajuan..." />
      </Bingkai>
    );
  }
  if (detail.isError) {
    return (
      <Bingkai>
        <TautanKembali sudahOwner={sudahOwner} />
        <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
      </Bingkai>
    );
  }

  const p = detail.data;
  return (
    <Bingkai>
      <TautanKembali sudahOwner={sudahOwner} />
      <KepalaHalaman
        judul={p.produk.nama}
        keterangan={`${p.produk.kode} · Pengajuan #${p.id}`}
        aksi={<Badge variant={VARIAN_STATUS[p.status]}>{LABEL_STATUS[p.status]}</Badge>}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <KartuHarga p={p} sudahOwner={sudahOwner} />
        <KartuPengajuan p={p} />
      </div>
      <Aksi p={p} sudahOwner={sudahOwner} />
    </Bingkai>
  );
}
