"use client";

import { CircleCheckIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { GalatKlien, pesanGalat } from "@/lib/api-klien";
import { angka } from "@/lib/format";
import { formatRupiah } from "@/lib/rupiah";
import { useFinalisasiOpname, useKembalikanOpname } from "../hooks";
import { PANJANG_CATATAN_MAKS, PANJANG_CATATAN_MIN } from "../skema";
import type { OpnameDetailDto } from "../tipe";

type Dialog = "kembalikan" | "finalisasi" | null;
type Galat = { judul: string; pesan: string[] };

/** 422 finalisasi membawa daftar produk yang stoknya akan negatif; tampilkan satu per baris. */
function keGalat(e: unknown): Galat {
  const pesan = e instanceof GalatKlien && e.detail ? Object.values(e.detail) : [];
  return { judul: pesanGalat(e), pesan };
}

function KotakGalat({ galat }: { galat: Galat | null }) {
  if (!galat) return null;
  return (
    <Alert variant="destructive">
      <AlertTitle>{galat.judul}</AlertTitle>
      {galat.pesan.length > 0 ? (
        <AlertDescription>
          <ul className="list-disc pl-5">
            {galat.pesan.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </AlertDescription>
      ) : null}
    </Alert>
  );
}

/** Aksi owner menempel di bawah layar supaya tetap terlihat saat menggulir baris yang panjang. */
function BilahAksi({ opname, buka }: { opname: OpnameDetailDto; buka: (d: Dialog) => void }) {
  const r = opname.ringkasan;
  return (
    <div data-bilah-bawah className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-border-default bg-surface p-4 shadow-md sm:flex-row sm:items-center sm:justify-between md:bottom-4 md:mx-0 md:rounded-lg md:border">
      <span className="flex flex-col">
        <span className="text-style-caption text-fg-muted">
          {angka(r.jumlahProduk)} produk · {angka(r.jumlahBerselisih)} berselisih
        </span>
        <span className="text-style-body-m-strong">Estimasi {formatRupiah(r.estimasiNilai)}</span>
      </span>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="outline" className="h-11" onClick={() => buka("kembalikan")}>
          <Undo2Icon aria-hidden />
          Kembalikan
        </Button>
        <Button className="h-11" onClick={() => buka("finalisasi")}>
          <CircleCheckIcon aria-hidden />
          Finalisasi
        </Button>
      </div>
    </div>
  );
}

/** Owner mengembalikan (catatan wajib) atau memfinalisasi opname yang sudah dikirim. */
export function AksiOwner({ opname }: { opname: OpnameDetailDto }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<Galat | null>(null);
  const kembalikan = useKembalikanOpname(opname.id);
  const finalisasi = useFinalisasiOpname(opname.id);
  const catatanCukup = catatan.trim().length >= PANJANG_CATATAN_MIN;

  const buka = (d: Dialog) => {
    setDialog(d);
    setGalat(null);
  };

  const jalankanKembalikan = async () => {
    try {
      await kembalikan.mutateAsync({ catatan });
      toast.add({ title: "Opname dikembalikan ke admin", type: "success" });
      setDialog(null);
      setCatatan("");
    } catch (e) {
      setGalat(keGalat(e));
    }
  };

  const jalankanFinalisasi = async () => {
    try {
      await finalisasi.mutateAsync();
      toast.add({ title: "Opname difinalisasi", description: "Stok sistem sudah dikoreksi.", type: "success" });
      setDialog(null);
    } catch (e) {
      setGalat(keGalat(e));
    }
  };

  return (
    <>
      <BilahAksi opname={opname} buka={buka} />
      <AlertDialog open={dialog !== null} onOpenChange={(terbuka) => (terbuka ? null : setDialog(null))}>
        {dialog === "kembalikan" ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Kembalikan opname ke admin?</AlertDialogTitle>
              <AlertDialogDescription>
                Status kembali menjadi draf supaya admin menghitung ulang. Stok sistem belum berubah.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="catatan-kembalikan" className="text-style-body-s font-bold">
                Catatan untuk admin (wajib, minimal {PANJANG_CATATAN_MIN} karakter)
              </label>
              <Textarea
                id="catatan-kembalikan"
                value={catatan}
                maxLength={PANJANG_CATATAN_MAKS}
                placeholder="Contoh: hitung ulang rak ban dalam, jumlahnya meragukan."
                aria-describedby="catatan-kembalikan-hitung"
                onChange={(e) => setCatatan(e.target.value)}
              />
              <span id="catatan-kembalikan-hitung" className="self-end text-style-caption text-fg-muted">
                {catatan.trim().length}/{PANJANG_CATATAN_MAKS}
              </span>
            </div>
            <KotakGalat galat={galat} />
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction disabled={!catatanCukup || kembalikan.isPending} onClick={jalankanKembalikan}>
                Kembalikan
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
        {dialog === "finalisasi" ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Finalisasi {opname.nomor}?</AlertDialogTitle>
              <AlertDialogDescription>
                Stok {angka(opname.ringkasan.jumlahBerselisih)} produk dikoreksi sebesar selisihnya dari stok saat ini. Opname
                yang final tidak bisa diubah; kesalahan dikoreksi dengan opname baru.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <KotakGalat galat={galat} />
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction disabled={finalisasi.isPending} onClick={jalankanFinalisasi}>
                {finalisasi.isPending ? "Memproses..." : "Finalisasi"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </>
  );
}
