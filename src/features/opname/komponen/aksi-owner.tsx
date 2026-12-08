"use client";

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
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" className="h-11" onClick={() => buka("kembalikan")}>
          Kembalikan
        </Button>
        <Button className="h-11" onClick={() => buka("finalisasi")}>
          Finalisasi
        </Button>
      </div>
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
                onChange={(e) => setCatatan(e.target.value)}
              />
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
                Stok {opname.ringkasan.jumlahBerselisih} produk dikoreksi sebesar selisihnya dari stok saat ini. Opname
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
