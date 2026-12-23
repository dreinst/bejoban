"use client";

import { KeyRound, Pencil } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { namaTampil } from "@/features/auth/peran";
import { pesanGalat } from "@/lib/api-klien";
import { useUbahPengguna } from "../hooks";
import type { PenggunaDto } from "../tipe";
import { LABEL_PERAN, teksCabang } from "./label";

type Props = { data: PenggunaDto[]; ubah: (p: PenggunaDto) => void; sandi: (p: PenggunaDto) => void };

function LencanaStatus({ aktif }: { aktif: boolean }) {
  return <Badge variant={aktif ? "sukses" : "outline"}>{aktif ? "Aktif" : "Nonaktif"}</Badge>;
}

function NamaPengguna({ p }: { p: PenggunaDto }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-style-body-m-strong">
        {namaTampil(p)}
        {p.diriSendiri ? <span className="text-style-body-s text-fg-muted"> (kamu)</span> : null}
      </span>
      <span className="truncate text-style-body-s text-fg-muted">{p.username}</span>
    </span>
  );
}

/** Nonaktifkan butuh konfirmasi karena sesi akun itu langsung berakhir. Aktifkan lagi langsung jalan. */
function TombolStatus({ p }: { p: PenggunaDto }) {
  const ubah = useUbahPengguna();
  const [konfirmasi, setKonfirmasi] = useState(false);
  if (p.diriSendiri) return null;
  const ganti = async (aktif: boolean) => {
    try {
      await ubah.mutateAsync({ id: p.id, aktif });
      toast.add({ title: aktif ? "Akun diaktifkan" : "Akun dinonaktifkan", description: namaTampil(p), type: "success" });
      setKonfirmasi(false);
    } catch (galat) {
      toast.add({ title: "Status gagal diubah", description: pesanGalat(galat), type: "error" });
    }
  };
  if (!p.aktif) {
    return (
      <Button variant="outline" size="sm" className="h-11 md:h-9" disabled={ubah.isPending} onClick={() => ganti(true)}>
        Aktifkan<span className="sr-only"> {namaTampil(p)}</span>
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={() => setKonfirmasi(true)}>
        Nonaktifkan<span className="sr-only"> {namaTampil(p)}</span>
      </Button>
      <AlertDialog open={konfirmasi} onOpenChange={(buka) => (buka ? null : setKonfirmasi(false))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nonaktifkan {namaTampil(p)}?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun {p.username} tidak bisa masuk lagi dan sesinya yang sedang terbuka langsung berakhir. Riwayat
              transaksi dan log tetap tersimpan. Akun bisa diaktifkan lagi kapan saja.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={ubah.isPending} onClick={() => ganti(false)}>
              {ubah.isPending ? "Memproses..." : "Nonaktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function TombolAksi({ p, ubah, sandi }: { p: PenggunaDto } & Omit<Props, "data">) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={() => ubah(p)}>
        <Pencil aria-hidden />
        Ubah<span className="sr-only"> {namaTampil(p)}</span>
      </Button>
      {p.diriSendiri ? null : (
        <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={() => sandi(p)}>
          <KeyRound aria-hidden />
          Ganti sandi<span className="sr-only"> {namaTampil(p)}</span>
        </Button>
      )}
      <TombolStatus p={p} />
    </div>
  );
}

export function DaftarPengguna(props: Props) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Peran</TableHead>
              <TableHead>Cabang</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.data.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <NamaPengguna p={p} />
                </TableCell>
                <TableCell>{LABEL_PERAN[p.peran]}</TableCell>
                <TableCell>{teksCabang(p)}</TableCell>
                <TableCell>
                  <LencanaStatus aktif={p.aktif} />
                </TableCell>
                <TableCell>
                  <TombolAksi p={p} ubah={props.ubah} sandi={props.sandi} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden">
        {props.data.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <NamaPengguna p={p} />
              <LencanaStatus aktif={p.aktif} />
            </div>
            <span className="text-style-body-s text-fg-muted">
              {LABEL_PERAN[p.peran]} · {teksCabang(p)}
            </span>
            <div className="border-t border-border-default pt-2">
              <TombolAksi p={p} ubah={props.ubah} sandi={props.sandi} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
