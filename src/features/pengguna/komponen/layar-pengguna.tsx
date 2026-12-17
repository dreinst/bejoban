"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { namaTampil, type Peran } from "@/features/auth/peran";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { pesanGalat } from "@/lib/api-klien";
import { useDaftarPengguna } from "../hooks";
import type { CabangPilihan, PenggunaDto } from "../tipe";
import { DaftarPengguna } from "./daftar-pengguna";
import { DialogPengguna } from "./dialog-pengguna";
import { DialogSandi } from "./dialog-sandi";

type Status = "aktif" | "nonaktif";
type Pilihan<T> = { value: T | null; label: ReactNode };
type Saringan = { kata: string; peran: Peran | null; status: Status | null };

const PILIHAN_PERAN: Pilihan<Peran>[] = [
  { value: null, label: "Semua peran" },
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin cabang" },
];

const PILIHAN_STATUS: Pilihan<Status>[] = [
  { value: null, label: "Semua status" },
  { value: "aktif", label: "Aktif" },
  { value: "nonaktif", label: "Nonaktif" },
];

/** Jumlah akun kecil dan semuanya sudah dimuat, jadi saringan cukup di klien. */
function saring(data: PenggunaDto[], s: Saringan): PenggunaDto[] {
  const kata = s.kata.trim().toLocaleLowerCase("id-ID");
  return data.filter((p) => {
    if (s.peran && p.peran !== s.peran) return false;
    if (s.status && p.aktif !== (s.status === "aktif")) return false;
    if (!kata) return true;
    return `${namaTampil(p)} ${p.username}`.toLocaleLowerCase("id-ID").includes(kata);
  });
}

function PilihSaringan<T>(props: { label: string; nilai: T | null; pilihan: Pilihan<T>[]; ganti: (v: T | null) => void }) {
  return (
    <Select items={props.pilihan} value={props.nilai} onValueChange={(v) => props.ganti(v)}>
      <SelectTrigger size="lg" aria-label={props.label} className="w-full md:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {props.pilihan.map((p) => (
          <SelectItem key={String(p.value)} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type Dialog =
  | { jenis: "tutup" }
  | { jenis: "pengguna"; pengguna: PenggunaDto | null }
  | { jenis: "sandi"; pengguna: PenggunaDto };

export function LayarPengguna({ cabang }: { cabang: CabangPilihan[] }) {
  const daftar = useDaftarPengguna();
  const [saringan, setSaringan] = useState<Saringan>({ kata: "", peran: null, status: null });
  const [dialog, setDialog] = useState<Dialog>({ jenis: "tutup" });
  const ubahSaringan = (s: Partial<Saringan>) => setSaringan((lama) => ({ ...lama, ...s }));
  const tutup = () => setDialog({ jenis: "tutup" });
  const bukaBaru = () => setDialog({ jenis: "pengguna", pengguna: null });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-8">
      <Link href="/pengaturan" className="w-fit text-style-body-s text-fg-muted hover:text-fg">
        &larr; Pengaturan
      </Link>
      <KepalaHalaman
        judul="Kelola pengguna"
        keterangan="Akun nonaktif tidak bisa masuk, dan sesinya yang sedang terbuka langsung berakhir."
        aksi={
          <Button className="h-11" onClick={bukaBaru}>
            Tambah akun
          </Button>
        }
      />
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <InputGroup className="h-11 md:max-w-sm">
          <InputGroupAddon>
            <SearchIcon aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={saringan.kata}
            onChange={(e) => ubahSaringan({ kata: e.target.value })}
            placeholder="Cari nama atau username"
            aria-label="Cari pengguna"
          />
        </InputGroup>
        <div className="grid grid-cols-2 gap-3 md:flex">
          <PilihSaringan
            label="Saring peran"
            nilai={saringan.peran}
            pilihan={PILIHAN_PERAN}
            ganti={(peran) => ubahSaringan({ peran })}
          />
          <PilihSaringan
            label="Saring status"
            nilai={saringan.status}
            pilihan={PILIHAN_STATUS}
            ganti={(status) => ubahSaringan({ status })}
          />
        </div>
      </div>
      {daftar.isPending ? (
        <KeadaanMemuat teks="Memuat pengguna..." />
      ) : daftar.isError ? (
        <KeadaanGalat pesan={pesanGalat(daftar.error)} ulangi={() => daftar.refetch()} />
      ) : (
        <IsiDaftar
          data={saring(daftar.data, saringan)}
          ubah={(p) => setDialog({ jenis: "pengguna", pengguna: p })}
          sandi={(p) => setDialog({ jenis: "sandi", pengguna: p })}
        />
      )}
      <DialogPengguna
        buka={dialog.jenis === "pengguna"}
        pengguna={dialog.jenis === "pengguna" ? dialog.pengguna : null}
        cabang={cabang}
        tutup={tutup}
      />
      <DialogSandi pengguna={dialog.jenis === "sandi" ? dialog.pengguna : null} tutup={tutup} />
    </main>
  );
}

function IsiDaftar(props: {
  data: PenggunaDto[];
  ubah: (p: PenggunaDto) => void;
  sandi: (p: PenggunaDto) => void;
}) {
  if (props.data.length === 0) {
    return <KeadaanKosong judul="Pengguna tidak ditemukan" keterangan="Coba kata kunci atau saringan lain." />;
  }
  return <DaftarPengguna data={props.data} ubah={props.ubah} sandi={props.sandi} />;
}
