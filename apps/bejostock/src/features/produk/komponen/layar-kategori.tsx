"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarKategori, useSegarkanMasterRealtime } from "../hooks";
import type { KategoriDto } from "../tipe";
import { DialogKategori } from "./dialog-kategori";
import { KartuKategori, TabelKategori } from "./daftar-kategori";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "./keadaan";

type Dialog = { buka: boolean; kategori: KategoriDto | null };

/** Kategori sedikit dan semuanya sudah dimuat, jadi pencarian cukup di klien. */
function saringKategori(data: KategoriDto[], kata: string): KategoriDto[] {
  const dicari = kata.trim().toLocaleLowerCase("id-ID");
  if (dicari === "") return data;
  return data.filter((k) => k.nama.toLocaleLowerCase("id-ID").includes(dicari));
}

export function LayarKategori() {
  useSegarkanMasterRealtime();
  const daftar = useDaftarKategori();
  const [kata, setKata] = useState("");
  const [dialog, setDialog] = useState<Dialog>({ buka: false, kategori: null });
  const bukaBaru = () => setDialog({ buka: true, kategori: null });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <Link href="/produk" className="w-fit text-style-body-s text-fg-muted hover:text-fg">
        &larr; Produk
      </Link>
      <KepalaHalaman
        judul="Kategori produk"
        keterangan="Kategori nonaktif tidak muncul di form produk baru; produk lamanya tetap tampil."
        aksi={
          <Button className="h-11" onClick={bukaBaru}>
            Tambah kategori
          </Button>
        }
      />
      <InputGroup className="h-11 md:max-w-sm">
        <InputGroupAddon>
          <SearchIcon aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={kata}
          onChange={(e) => setKata(e.target.value)}
          placeholder="Cari nama kategori"
          aria-label="Cari kategori"
        />
      </InputGroup>
      <IsiKategori
        daftar={daftar}
        kata={kata}
        ubah={(k) => setDialog({ buka: true, kategori: k })}
        tambah={bukaBaru}
      />
      <DialogKategori
        buka={dialog.buka}
        kategori={dialog.kategori}
        tutup={() => setDialog({ buka: false, kategori: null })}
      />
    </main>
  );
}

function IsiKategori(props: {
  daftar: ReturnType<typeof useDaftarKategori>;
  kata: string;
  ubah: (k: KategoriDto) => void;
  tambah: () => void;
}) {
  const { daftar } = props;
  if (daftar.isPending) return <KeadaanMemuat teks="Memuat kategori..." />;
  if (daftar.isError) return <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />;
  if (daftar.data.length === 0) {
    return (
      <KeadaanKosong
        judul="Belum ada kategori"
        keterangan="Buat kategori pertama, misalnya Ban atau Jasa servis."
        aksi={
          <Button className="h-11" onClick={props.tambah}>
            Tambah kategori
          </Button>
        }
      />
    );
  }
  const tampil = saringKategori(daftar.data, props.kata);
  if (tampil.length === 0) {
    return <KeadaanKosong judul="Kategori tidak ditemukan" keterangan="Coba kata kunci lain." />;
  }
  return (
    <>
      <TabelKategori data={tampil} ubah={props.ubah} />
      <KartuKategori data={tampil} ubah={props.ubah} />
    </>
  );
}
