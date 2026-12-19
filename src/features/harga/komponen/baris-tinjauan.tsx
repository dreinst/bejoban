"use client";

import { CheckIcon, FlagIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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
import { BadgeJenis } from "./badge-jenis";
import { LABEL_STATUS_TINJAUAN, VARIAN_STATUS_TINJAUAN } from "./label";

type StatusTanda = InputTandaiTinjauan["status"];

const JUDUL_TANDA: Record<StatusTanda, string> = {
  ditinjau: "Ubah status menjadi Ditinjau (wajar)",
  ditandai: "Ubah status menjadi Ditandai (perlu dibahas)",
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

function Peninjau({ t }: { t: TinjauanDto }) {
  if (!t.peninjau || !t.ditinjau) return null;
  return (
    <p className="text-style-caption text-fg-muted">
      Ditinjau {t.peninjau.username}, {formatWaktuWIB(t.ditinjau)}
    </p>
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
        <AlertDialogCancel className="h-11">Batal</AlertDialogCancel>
        <AlertDialogAction className="h-11" disabled={tandai.isPending} onClick={kirim}>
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
    <article className="flex h-full flex-col gap-3 rounded-lg border border-border-default bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <BadgeJenis jenis={t.jenis} />
          <Badge variant={VARIAN_STATUS_TINJAUAN[t.status]}>{LABEL_STATUS_TINJAUAN[t.status]}</Badge>
        </div>
        {t.nilai ? <span className="text-style-h3 whitespace-nowrap">{formatRupiah(t.nilai)}</span> : null}
      </div>
      <p className="text-style-body-m-strong">{t.ringkasan}</p>
      <div className="flex flex-col gap-1">
        <Transaksi t={t} />
        <p className="text-style-caption text-fg-muted">{formatWaktuWIB(t.dibuat)}</p>
        <Peninjau t={t} />
      </div>
      {t.catatan ? (
        <blockquote className="whitespace-pre-line rounded-md border-l-4 border-accent bg-surface-subtle px-3 py-2 text-style-body-s">
          {t.catatan}
        </blockquote>
      ) : null}
      <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-border-default pt-3">
        <Button variant="outline" className="h-11" onClick={() => setTanda("ditandai")}>
          <FlagIcon aria-hidden />
          {LABEL_STATUS_TINJAUAN.ditandai}
        </Button>
        <Button variant="outline" className="h-11" onClick={() => setTanda("ditinjau")}>
          <CheckIcon aria-hidden />
          {LABEL_STATUS_TINJAUAN.ditinjau}
        </Button>
      </div>
      <AlertDialog open={tanda !== null} onOpenChange={(terbuka) => (terbuka ? null : setTanda(null))}>
        {tanda ? <DialogTanda t={t} status={tanda} tutup={() => setTanda(null)} /> : null}
      </AlertDialog>
    </article>
  );
}
