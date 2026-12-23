"use client";

import { BellRingIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  KeadaanGalat,
  KeadaanKosong,
  KeadaanMemuat,
  KepalaHalaman,
  NavigasiHalaman,
} from "@/features/produk/komponen/keadaan";
import { KotakCari, PilihSaringan, pilihanKategori } from "@/features/produk/komponen/saringan-produk";
import { useDaftarKategori } from "@/features/produk/hooks";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarBatas, useSegarkanPeringatanRealtime, useSimpanBatas } from "../hooks";
import { halamanProduk, halamanTersedia, produkTidakSah, type Isian } from "../isian-batas";
import { galatIsianBatas } from "../skema";
import type { BarisBatasDto, InputBatas } from "../tipe";
import { fokusIsianBatas, KartuBatas, TabelBatas, type KolomCabang } from "./daftar-batas";
import { KELAS_TOMBOL_ORANYE_MUDA } from "./gaya";

/** Satu halaman dibatasi supaya mengetik di satu isian tidak merender ulang ribuan baris sekaligus. */
const PER_HALAMAN = 50;

type FilterBatas = { q: string; kategoriId: number | null };

function cocokPencarian(baris: BarisBatasDto, filter: FilterBatas): boolean {
  if (filter.kategoriId !== null && baris.kategori.id !== filter.kategoriId) return false;
  const kata = filter.q.trim().toLowerCase();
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

/** Kolom stok mengikuti cabang yang muncul di data, berurutan menurut id (Toko Utama lalu Karanglo). */
function kolomCabang(data: BarisBatasDto[]): KolomCabang[] {
  const peta = new Map<number, string>();
  for (const baris of data) {
    for (const s of baris.stok) peta.set(s.cabangId, s.nama);
  }
  return [...peta].map(([cabangId, nama]) => ({ cabangId, nama })).sort((a, b) => a.cabangId - b.cabangId);
}

/** Halaman batas hanya berisi produk barang, jadi kategori jasa tidak ditawarkan. */
function Saringan(props: { filter: FilterBatas; ubah: (f: Partial<FilterBatas>) => void }) {
  const kategori = useDaftarKategori();
  const kategoriBarang = (kategori.data ?? []).filter((k) => k.tipe === "barang");
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <KotakCari
        kata={props.filter.q}
        ubah={(q) => props.ubah({ q })}
        placeholder="Cari nama atau kode produk"
        label="Cari produk"
        className="md:w-80"
      />
      <PilihSaringan
        label="Kategori"
        nilai={props.filter.kategoriId}
        pilihan={pilihanKategori(kategoriBarang)}
        ganti={(kategoriId) => props.ubah({ kategoriId })}
        className="md:w-52"
      />
    </div>
  );
}

type PropsBilahSimpan = {
  jumlah: number;
  jumlahTidakSah: number;
  menyimpan: boolean;
  lihatTidakSah: () => void;
  batal: () => void;
  simpan: () => void;
};

function BilahSimpan(props: PropsBilahSimpan) {
  const adaTidakSah = props.jumlahTidakSah > 0;
  if (props.jumlah === 0 && !adaTidakSah) return null;
  return (
    <div data-bilah-bawah className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-default bg-surface px-4 py-3 md:-mx-8 md:px-8">
      {adaTidakSah ? (
        <Button variant="link" className="h-11 px-0" onClick={props.lihatTidakSah}>
          Lihat {props.jumlahTidakSah} isian tidak valid
        </Button>
      ) : (
        <span className="text-style-body-s text-fg-muted">{props.jumlah} produk berubah</span>
      )}
      <div className="flex gap-2">
        <Button variant="outline" className="h-11" onClick={props.batal} disabled={props.menyimpan}>
          Batalkan
        </Button>
        <Button className="h-11" onClick={props.simpan} disabled={props.menyimpan || adaTidakSah || props.jumlah === 0}>
          {props.menyimpan ? "Menyimpan…" : "Simpan batas"}
        </Button>
      </div>
    </div>
  );
}

function useFilterBatas(): [FilterBatas, number, (f: Partial<FilterBatas>) => void, (h: number) => void] {
  const [filter, setFilter] = useState<FilterBatas>({ q: "", kategoriId: null });
  const [halaman, setHalaman] = useState(1);
  // Saringan baru selalu mulai dari halaman 1, supaya hasil yang sedikit tidak tersembunyi di halaman kosong.
  const ubahFilter = (f: Partial<FilterBatas>) => {
    setFilter((lama) => ({ ...lama, ...f }));
    setHalaman(1);
  };
  return [filter, halaman, ubahFilter, setHalaman];
}

type PropsDaftarTerlihat = {
  terlihat: BarisBatasDto[];
  cabang: KolomCabang[];
  isian: Isian;
  ubah: (produkId: number, teks: string) => void;
  halaman: number;
  pindah: (halaman: number) => void;
};

function DaftarTerlihat(props: PropsDaftarTerlihat) {
  const halaman = halamanTersedia(props.halaman, props.terlihat.length, PER_HALAMAN);
  const awal = (halaman - 1) * PER_HALAMAN;
  const potongan = props.terlihat.slice(awal, awal + PER_HALAMAN);
  if (potongan.length === 0) {
    return <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata kunci atau kategori lain." />;
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-style-body-s text-fg-muted">
        {awal + 1}–{awal + potongan.length} dari {props.terlihat.length} produk
      </p>
      <TabelBatas data={potongan} cabang={props.cabang} isian={props.isian} ubah={props.ubah} />
      <KartuBatas data={potongan} cabang={props.cabang} isian={props.isian} ubah={props.ubah} />
      <NavigasiHalaman halaman={halaman} total={props.terlihat.length} per={PER_HALAMAN} pindah={props.pindah} />
    </div>
  );
}

function IsiBatas({ data }: { data: BarisBatasDto[] }) {
  const [filter, halaman, ubahFilter, setHalaman] = useFilterBatas();
  const [isian, setIsian] = useState<Isian>({});
  const simpan = useSimpanBatas();
  const berubah = barisBerubah(data, isian);
  const tidakSah = produkTidakSah(data, isian);
  const terlihat = data.filter((b) => cocokPencarian(b, filter));

  /** Isian yang salah bisa ada di halaman lain atau tersembunyi oleh saringan; pindah ke sana lalu fokus. */
  const lihatTidakSah = () => {
    const produkId = tidakSah[0];
    let halamanTujuan = halamanProduk(terlihat, produkId, PER_HALAMAN);
    if (halamanTujuan === null) {
      ubahFilter({ q: "", kategoriId: null });
      halamanTujuan = halamanProduk(data, produkId, PER_HALAMAN);
    }
    setHalaman(halamanTujuan ?? 1);
    // Barisnya baru ada di layar setelah React menggambar halaman tujuan.
    requestAnimationFrame(() => fokusIsianBatas(produkId));
  };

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
      <Saringan filter={filter} ubah={ubahFilter} />
      {simpan.isError ? (
        <Alert variant="destructive">
          <AlertTitle>Batas gagal disimpan</AlertTitle>
          <AlertDescription>{pesanGalat(simpan.error)}</AlertDescription>
        </Alert>
      ) : null}
      <DaftarTerlihat
        terlihat={terlihat}
        cabang={kolomCabang(data)}
        isian={isian}
        ubah={(produkId, teks) => setIsian((lama) => ({ ...lama, [produkId]: teks }))}
        halaman={halaman}
        pindah={setHalaman}
      />
      <BilahSimpan
        jumlah={berubah.length}
        jumlahTidakSah={tidakSah.length}
        lihatTidakSah={lihatTidakSah}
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
          <Link href="/peringatan" className={buttonVariants({ variant: "outline", className: KELAS_TOMBOL_ORANYE_MUDA })}>
            <BellRingIcon aria-hidden />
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
