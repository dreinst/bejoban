"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { formatWaktuWIB } from "@/lib/waktu";
import { useTandaiTinjauan } from "../hooks";
import { PANJANG_CATATAN_MAKS } from "../skema";
import type { InputTandaiTinjauan, TinjauanDto } from "../tipe";
import { LABEL_JENIS, LABEL_STATUS_TINJAUAN, VARIAN_STATUS_TINJAUAN } from "./label";

type StatusTanda = InputTandaiTinjauan["status"];

const JUDUL_TANDA: Record<StatusTanda, string> = {
  ditinjau: "Tandai sudah ditinjau (wajar)",
  ditandai: "Tandai perlu dibahas",
};

function Transaksi({ t }: { t: TinjauanDto }) {
  if (!t.transaksi) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-style-caption text-fg-muted">
      <Link href={`/kasir/transaksi/${t.transaksi.id}`} className="text-accent-fg underline underline-offset-4">Nota {t.transaksi.nomor}</Link>
      {t.jenis === "diskon" && t.transaksi.sudahVoid ? <Badge variant="destructive">Nota void</Badge> : null}
    </span>
  );
}

function DialogTanda({ t, status, tutup }: { t: TinjauanDto; status: StatusTanda; tutup: () => void }) {
  const [catatan, setCatatan] = useState(t.catatan ?? "");
  const [galat, setGalat] = useState<string | null>(null);
  const tandai = useTandaiTinjauan();

  const kirim = async () => {
    try {
      await tandai.mutateAsync({ id: t.id, input: { status, catatan } });
      tutup();
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{JUDUL_TANDA[status]}</AlertDialogTitle>
      </AlertDialogHeader>
      <p className="text-style-body-s text-fg-muted">{t.ringkasan}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`catatan-${t.id}`} className="text-style-body-s font-bold">
          Catatan (opsional)
        </label>
        <Textarea
          id={`catatan-${t.id}`}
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
        <AlertDialogAction disabled={tandai.isPending} onClick={kirim}>
          Simpan
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}

/** Satu pengecualian kasir/transfer. Menandai tidak mengubah transaksi, stok, atau total. */
export function BarisTinjauan({ t }: { t: TinjauanDto }) {
  const [tanda, setTanda] = useState<StatusTanda | null>(null);
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="gelap">{LABEL_JENIS[t.jenis]}</Badge>
        <Badge variant={VARIAN_STATUS_TINJAUAN[t.status]}>{LABEL_STATUS_TINJAUAN[t.status]}</Badge>
        {t.nilai ? <span className="ml-auto text-style-body-m-strong">{formatRupiah(t.nilai)}</span> : null}
      </div>
      <p className="text-style-body-m">{t.ringkasan}</p>
      <Transaksi t={t} />
      <p className="text-style-caption text-fg-muted">
        {formatWaktuWIB(t.dibuat)}
        {t.peninjau && t.ditinjau ? ` · ditinjau ${t.peninjau.username}, ${formatWaktuWIB(t.ditinjau)}` : null}
      </p>
      {t.catatan ? <p className="whitespace-pre-line text-style-body-s">Catatan: {t.catatan}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" onClick={() => setTanda("ditinjau")}>
          Ditinjau
        </Button>
        <Button variant="outline" className="h-11" onClick={() => setTanda("ditandai")}>
          Ditandai
        </Button>
      </div>
      <AlertDialog open={tanda !== null} onOpenChange={(terbuka) => (terbuka ? null : setTanda(null))}>
        {tanda ? <DialogTanda t={t} status={tanda} tutup={() => setTanda(null)} /> : null}
      </AlertDialog>
    </article>
  );
}
