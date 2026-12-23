"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export function FormEkspor({ cabang, owner, hariIni }: { cabang: { id: number; nama: string }[]; owner: boolean; hariIni: string }) {
  const [dari, setDari] = useState(`${hariIni.slice(0, 8)}01`);
  const [sampai, setSampai] = useState(hariIni);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const ringkasanGalat = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (galat) ringkasanGalat.current?.focus(); }, [galat]);

  async function unduh(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (memuat) return;
    const data = new FormData(e.currentTarget);
    const param = new URLSearchParams();
    for (const [k, v] of data) if (typeof v === "string" && v !== "") param.set(k, v);
    setMemuat(true); setGalat(null); setPesan("");
    try {
      const res = await fetch(`/api/v1/kasir/ekspor?${param}`);
      if (!res.ok) {
        const isi = await res.json().catch(() => null);
        throw new Error(isi?.error?.pesan ?? "Ekspor gagal. Coba lagi.");
      }
      const url = URL.createObjectURL(await res.blob());
      const tautan = document.createElement("a");
      tautan.href = url;
      tautan.download = `penjualan-${param.get("dari")}-${param.get("sampai")}.csv`;
      document.body.append(tautan); tautan.click(); tautan.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPesan("CSV sudah disiapkan. Periksa unduhan browser.");
    } catch (e) {
      setGalat(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Tidak dapat terhubung. Periksa koneksi lalu coba lagi.");
    } finally { setMemuat(false); }
  }

  return <section aria-labelledby="judul-ekspor" className="rounded-lg border border-border-default bg-surface p-4">
    <h2 id="judul-ekspor" className="text-style-h3 text-fg">Ekspor penjualan</h2>
    <p className="mt-2 text-style-body-s text-fg-muted">Satu baris per produk/batch, termasuk jasa. Pilih status Selesai untuk analisis penjualan; nota dibatalkan hanya untuk audit. Maksimal 10.000 baris per unduhan.</p>
    <form action="/api/v1/kasir/ekspor" method="get" onSubmit={unduh} aria-labelledby="judul-ekspor" className="mt-4 flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input type="date" name="dari" label="Dari tanggal (WIB)" required min="1970-01-01" max={sampai || hariIni} value={dari} disabled={memuat} onChange={(e) => { setDari(e.target.value); setGalat(null); setPesan(""); }} />
        <Input type="date" name="sampai" label="Sampai tanggal (WIB)" required min={dari || "1970-01-01"} value={sampai} disabled={memuat} onChange={(e) => { setSampai(e.target.value); setGalat(null); setPesan(""); }} />
        {owner ? <div className="flex flex-col gap-1">
          <label htmlFor="cabang-ekspor" className="text-style-label-kolom text-fg-label">Cabang ekspor</label>
          <NativeSelect id="cabang-ekspor" name="cabangId" disabled={memuat} onChange={() => { setGalat(null); setPesan(""); }} className="w-full">
            <NativeSelectOption value="">Semua cabang</NativeSelectOption>
            {cabang.map((c) => <NativeSelectOption key={c.id} value={String(c.id)}>{c.nama}</NativeSelectOption>)}
          </NativeSelect>
        </div> : null}
        <div className="flex flex-col gap-1">
          <label htmlFor="status-ekspor" className="text-style-label-kolom text-fg-label">Status nota</label>
          <NativeSelect id="status-ekspor" name="status" defaultValue="selesai" disabled={memuat} onChange={() => { setGalat(null); setPesan(""); }} className="w-full">
            <NativeSelectOption value="selesai">Selesai</NativeSelectOption>
            <NativeSelectOption value="void">Dibatalkan (void)</NativeSelectOption>
            <NativeSelectOption value="semua">Semua status</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>
      {galat ? <p ref={ringkasanGalat} tabIndex={-1} role="alert" className="text-style-body-s text-fg-danger">{galat}</p> : null}
      <p role="status" className="text-style-body-s text-fg-muted">{pesan}</p>
      <Button type="submit" variant="outline" className="self-start" disabled={memuat} memuat={memuat}>Unduh CSV penjualan</Button>
    </form>
  </section>;
}
