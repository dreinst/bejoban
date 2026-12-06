"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarBatas, useSegarkanPeringatanRealtime, useSimpanBatas } from "../hooks";
import { galatIsianBatas } from "../skema";
import type { BarisBatasDto, InputBatas } from "../tipe";
import { BarisBatas } from "./baris-batas";

type Isian = Record<number, string>;

function cocokPencarian(baris: BarisBatasDto, q: string, kategoriId: string): boolean {
  if (kategoriId !== "" && String(baris.kategori.id) !== kategoriId) return false;
  const kata = q.trim().toLowerCase();
  if (kata === "") return true;
  return baris.nama.toLowerCase().includes(kata) || baris.kode.toLowerCase().includes(kata);
}

/** Hanya baris yang isiannya sah dan berbeda dari batas tersimpan yang dikirim. */
function barisBerubah(data: BarisBatasDto[], isian: Isian): InputBatas[] {
  return data.flatMap((b) => {
    const teks = isian[b.produkId];
    if (teks === undefined || galatIsianBatas(teks) !== null) return [];
    const batas = Number(teks);
    return batas === b.batas ? [] : [{ produkId: b.produkId, batas }];
  });
}

function adaIsianTidakSah(isian: Isian): boolean {
  return Object.values(isian).some((teks) => galatIsianBatas(teks) !== null);
}

function daftarKategori(data: BarisBatasDto[]): { id: number; nama: string }[] {
  const peta = new Map(data.map((b) => [b.kategori.id, b.kategori.nama]));
  return [...peta].map(([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama));
}

function Saringan(props: {
  q: string;
  setQ: (v: string) => void;
  kategoriId: string;
  setKategoriId: (v: string) => void;
  kategori: { id: number; nama: string }[];
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <Input
        type="search"
        value={props.q}
        onChange={(e) => props.setQ(e.target.value)}
        placeholder="Cari nama atau kode produk"
        aria-label="Cari produk"
        className="h-11 md:max-w-xs"
      />
      <NativeSelect
        size="lg"
        aria-label="Kategori"
        value={props.kategoriId}
        onChange={(e) => props.setKategoriId(e.target.value)}
        className="w-full md:w-48"
      >
        <NativeSelectOption value="">Semua kategori</NativeSelectOption>
        {props.kategori.map((k) => (
          <NativeSelectOption key={k.id} value={String(k.id)}>
            {k.nama}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}

function BilahSimpan(props: { jumlah: number; tidakSah: boolean; menyimpan: boolean; batal: () => void; simpan: () => void }) {
  if (props.jumlah === 0 && !props.tidakSah) return null;
  const keterangan = props.tidakSah ? "Perbaiki isian yang tidak valid" : `${props.jumlah} produk berubah`;
  return (
    <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-default bg-surface px-4 py-3 md:-mx-8 md:px-8">
      <span className="text-style-body-s text-fg-muted">{keterangan}</span>
      <div className="flex gap-2">
        <Button variant="outline" className="h-11" onClick={props.batal} disabled={props.menyimpan}>
          Batalkan
        </Button>
        <Button className="h-11" onClick={props.simpan} disabled={props.menyimpan || props.tidakSah || props.jumlah === 0}>
          {props.menyimpan ? "Menyimpan…" : "Simpan batas"}
        </Button>
      </div>
    </div>
  );
}

function IsiBatas({ data }: { data: BarisBatasDto[] }) {
  const [q, setQ] = useState("");
  const [kategoriId, setKategoriId] = useState("");
  const [isian, setIsian] = useState<Isian>({});
  const simpan = useSimpanBatas();
  const berubah = barisBerubah(data, isian);
  const terlihat = data.filter((b) => cocokPencarian(b, q, kategoriId));

  const kirim = () => {
    simpan.mutate(berubah, {
      onSuccess: (hasil) => {
        setIsian({});
        toast.add({ title: "Batas minimum tersimpan", description: `${hasil.jumlahDiubah} produk diperbarui`, type: "success" });
      },
    });
  };

  return (
    <>
      <Saringan q={q} setQ={setQ} kategoriId={kategoriId} setKategoriId={setKategoriId} kategori={daftarKategori(data)} />
      {simpan.isError ? (
        <Alert variant="destructive">
          <AlertTitle>Batas gagal disimpan</AlertTitle>
          <AlertDescription>{pesanGalat(simpan.error)}</AlertDescription>
        </Alert>
      ) : null}
      {terlihat.length === 0 ? (
        <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata kunci atau kategori lain." />
      ) : (
        <ul className="flex flex-col gap-2">
          {terlihat.map((b) => (
            <BarisBatas
              key={b.produkId}
              baris={b}
              isian={isian[b.produkId]}
              ubah={(teks) => setIsian((lama) => ({ ...lama, [b.produkId]: teks }))}
            />
          ))}
        </ul>
      )}
      <BilahSimpan
        jumlah={berubah.length}
        tidakSah={adaIsianTidakSah(isian)}
        menyimpan={simpan.isPending}
        batal={() => setIsian({})}
        simpan={kirim}
      />
    </>
  );
}

/** Owner mengatur satu angka batas per produk; disimpan ke semua cabang produk itu. */
export function LayarBatas() {
  useSegarkanPeringatanRealtime();
  const daftar = useDaftarBatas();

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman
        judul="Batas minimum stok"
        keterangan="Satu batas per produk, berlaku di semua cabang. Isi 0 untuk mematikan peringatan produk itu."
        aksi={
          <Link href="/peringatan" className={buttonVariants({ variant: "outline", className: "h-11" })}>
            Lihat peringatan
          </Link>
        }
      />
      {daftar.isPending ? <KeadaanMemuat teks="Memuat produk..." /> : null}
      {daftar.isError ? <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} /> : null}
      {daftar.isSuccess && daftar.data.length === 0 ? (
        <KeadaanKosong judul="Belum ada produk barang" keterangan="Tambahkan produk barang lebih dulu di halaman Produk." />
      ) : null}
      {daftar.isSuccess && daftar.data.length > 0 ? <IsiBatas data={daftar.data} /> : null}
    </main>
  );
}
