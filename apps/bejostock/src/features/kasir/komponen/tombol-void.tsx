"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { panggilApi, pesanGalat } from "@/lib/api-klien";

export function TombolVoid({ id, nomor }: { id: number; nomor: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const kembali = useRef<HTMLButtonElement>(null);
  const [alasan, setAlasan] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const router = useRouter();

  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (memuat || alasan.trim().length < 3) return;
    setMemuat(true);
    setGalat(null);
    try {
      await panggilApi(`/api/v1/kasir/transaksi/${id}/void`, { method: "POST", body: { alasan: alasan.trim() } });
      dialog.current?.close();
      router.refresh();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMemuat(false);
    }
  }

  return <>
    <Button type="button" variant="destructive" className="self-start" onClick={() => {
      dialog.current?.showModal();
      kembali.current?.focus();
    }}>Batalkan nota</Button>
    <dialog ref={dialog} aria-labelledby="judul-void" aria-describedby="deskripsi-void"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-lg border border-border-default bg-surface p-6 text-fg shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/60">
      <form onSubmit={kirim} className="flex flex-col gap-4">
        <h1 id="judul-void" className="text-style-h3">Batalkan nota {nomor}?</h1>
        <p id="deskripsi-void" className="text-style-body-m text-fg-muted">Seluruh nota akan ditandai void. Stok barang dikembalikan ke batch asal dan pembatalan dicatat untuk ditinjau owner. Pembatalan tidak dapat diurungkan.</p>
        <Input label="Alasan pembatalan" value={alasan} minLength={3} maxLength={120} required disabled={memuat}
          bantuan="Isi 3–120 karakter." onChange={(e) => setAlasan(e.target.value)} />
        {galat ? <p role="alert" className="text-style-body-s text-fg-danger">{galat}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button ref={kembali} type="button" variant="outline" disabled={memuat} onClick={() => dialog.current?.close()}>Kembali</Button>
          <Button type="submit" variant="destructive" memuat={memuat} disabled={memuat || alasan.trim().length < 3}>Ya, batalkan nota</Button>
        </div>
      </form>
    </dialog>
  </>;
}
