"use client";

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
import type { PengajuanDetailDto } from "../tipe";
import { DialogKeputusan } from "./dialog-keputusan";
import { LABEL_STATUS, LABEL_TIPE, teksSelisih, VARIAN_STATUS } from "./label";

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-style-body-s text-fg-muted">{label}</dt>
      <dd className="text-style-body-m sm:text-right">{children}</dd>
    </div>
  );
}

function teksMargin(persen: number | null | undefined): string {
  if (persen === null || persen === undefined) return "-";
  return `${persen.toLocaleString("id-ID")}%`;
}

function KartuHarga({ p, sudahOwner }: { p: PengajuanDetailDto; sudahOwner: boolean }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="text-style-body-m text-fg-muted line-through">{formatRupiah(p.hargaLama)}</span>
        <span className="text-style-h2">{formatRupiah(p.hargaBaru)}</span>
      </p>
      <dl className="flex flex-col gap-2">
        <Baris label="Selisih">{teksSelisih(Number(p.selisih), p.selisihPersen)}</Baris>
        <Baris label="Harga beli batch">{formatRupiah(p.batch.hargaBeli)}</Baris>
        <Baris label="Harga jual batch sekarang">{formatRupiah(p.batch.hargaJualSekarang)}</Baris>
        {sudahOwner ? (
          <Baris label="Margin lama → baru">
            {teksMargin(p.marginLamaPersen)} → {teksMargin(p.marginBaruPersen)}
          </Baris>
        ) : null}
        <Baris label="Sisa stok batch">{p.batch.sisa} pcs</Baris>
        <Baris label="Tanggal masuk batch">{tanggal(p.batch.tanggalMasuk)}</Baris>
      </dl>
    </section>
  );
}

function KartuKeterangan({ p }: { p: PengajuanDetailDto }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <dl className="flex flex-col gap-2">
        <Baris label="Tipe">{LABEL_TIPE[p.tipe]}</Baris>
        <Baris label="Cabang">{p.cabang.nama}</Baris>
        <Baris label="Diajukan">
          {p.pengaju.username} · {formatWaktuWIB(p.dibuat)}
        </Baris>
        {p.diputuskan ? (
          <Baris label="Diputuskan">
            {p.penyetuju?.username ?? "-"} · {formatWaktuWIB(p.diputuskan)}
          </Baris>
        ) : null}
      </dl>
      <div className="flex flex-col gap-1">
        <span className="text-style-body-s text-fg-muted">Alasan</span>
        <p className="whitespace-pre-line text-style-body-m">{p.alasan}</p>
      </div>
      {p.catatanKeputusan ? (
        <div className="flex flex-col gap-1">
          <span className="text-style-body-s text-fg-muted">Catatan owner</span>
          <p className="whitespace-pre-line text-style-body-m">{p.catatanKeputusan}</p>
        </div>
      ) : null}
    </section>
  );
}

function Aksi({ p, sudahOwner }: { p: PengajuanDetailDto; sudahOwner: boolean }) {
  if (p.status !== "menunggu") {
    return <p className="text-style-body-s text-fg-muted">Pengajuan ini sudah diputuskan dan hanya bisa dibaca.</p>;
  }
  if (!sudahOwner) return <p className="text-style-body-s text-fg-muted">Menunggu keputusan owner.</p>;
  return <DialogKeputusan p={p} />;
}

/** Owner memutuskan di sini; admin melihat status pengajuan cabangnya. Margin hanya dikirim server untuk owner. */
export function LayarDetailPengajuan({ id, peran }: { id: number; peran: Peran }) {
  useSegarkanPengajuanRealtime();
  const detail = useDetailPengajuan(id);
  const sudahOwner = peran === "owner";

  if (detail.isPending) {
    return (
      <main className="p-4 md:p-8">
        <KeadaanMemuat teks="Memuat pengajuan..." />
      </main>
    );
  }
  if (detail.isError) {
    return (
      <main className="p-4 md:p-8">
        <KeadaanGalat pesan={pesanGalat(detail.error)} ulangi={() => detail.refetch()} />
      </main>
    );
  }

  const p = detail.data;
  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul={p.produk.nama}
        keterangan={`${p.produk.kode} · pengajuan #${p.id}`}
        aksi={
          <Link href="/harga" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Kembali
          </Link>
        }
      />
      <Badge variant={VARIAN_STATUS[p.status]} className="self-start">
        {LABEL_STATUS[p.status]}
      </Badge>
      <div className="grid gap-4 lg:grid-cols-2">
        <KartuHarga p={p} sudahOwner={sudahOwner} />
        <KartuKeterangan p={p} />
      </div>
      <Aksi p={p} sudahOwner={sudahOwner} />
    </main>
  );
}
