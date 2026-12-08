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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { usePutuskanPengajuan } from "../hooks";
import { PANJANG_CATATAN_MAKS } from "../skema";
import type { Keputusan, PengajuanDetailDto } from "../tipe";

const TEKS: Record<Keputusan, { judul: string; tombol: string; hasil: string }> = {
  setujui: { judul: "Setujui harga baru?", tombol: "Setujui", hasil: "Pengajuan disetujui" },
  tolak: { judul: "Tolak pengajuan ini?", tombol: "Tolak", hasil: "Pengajuan ditolak" },
};

function keterangan(keputusan: Keputusan, p: PengajuanDetailDto): string {
  if (keputusan === "tolak") return `Harga batch tetap ${formatRupiah(p.hargaLama)}.`;
  const acuan = p.tipe === "restock" ? " Harga acuan produk juga ikut berubah." : "";
  return `Harga jual batch ini menjadi ${formatRupiah(p.hargaBaru)}. Batch lain tidak berubah.${acuan}`;
}

/** Tombol Setujui dan Tolak, masing-masing dengan konfirmasi dan catatan opsional. */
export function DialogKeputusan({ p }: { p: PengajuanDetailDto }) {
  const [keputusan, setKeputusan] = useState<Keputusan | null>(null);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const putuskan = usePutuskanPengajuan(p.id);

  const buka = (k: Keputusan) => {
    setKeputusan(k);
    setCatatan("");
    setGalat(null);
  };

  const kirim = async () => {
    if (!keputusan) return;
    try {
      await putuskan.mutateAsync({ keputusan, input: { catatan } });
      toast.add({ title: TEKS[keputusan].hasil, type: "success" });
      setKeputusan(null);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button className="h-11" onClick={() => buka("setujui")}>
          Setujui
        </Button>
        <Button variant="outline" className="h-11" onClick={() => buka("tolak")}>
          Tolak
        </Button>
      </div>
      <AlertDialog open={keputusan !== null} onOpenChange={(terbuka) => (terbuka ? null : setKeputusan(null))}>
        {keputusan ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{TEKS[keputusan].judul}</AlertDialogTitle>
              <AlertDialogDescription>{keterangan(keputusan, p)}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="catatan-keputusan" className="text-style-body-s font-bold">
                Catatan (opsional)
              </label>
              <Textarea
                id="catatan-keputusan"
                value={catatan}
                maxLength={PANJANG_CATATAN_MAKS}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </div>
            {galat ? (
              <Alert variant="destructive">
                <AlertDescription>{galat}</AlertDescription>
              </Alert>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                variant={keputusan === "tolak" ? "destructive" : "default"}
                disabled={putuskan.isPending}
                onClick={kirim}
              >
                {TEKS[keputusan].tombol}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </>
  );
}
