"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import Joi from "joi";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { namaTampil } from "@/features/auth/peran";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { opsiJoi } from "@/lib/api";
import { useSandiPengguna } from "../hooks";
import { PANJANG_SANDI_MIN, skemaSandiPengguna } from "../skema";
import type { PenggunaDto } from "../tipe";

type IsiForm = { sandiBaru: string; ulangi: string };

/** Ulangi sandi hanya dicek di form; server menerima sandiBaru saja. */
const skemaForm = Joi.object<IsiForm>({
  sandiBaru: skemaSandiPengguna.extract("sandiBaru"),
  ulangi: Joi.any().valid(Joi.ref("sandiBaru")).required().messages({ "any.only": "Kata sandi tidak sama" }),
});

/** Owner mengatur ulang sandi akun lain, misalnya admin yang lupa sandi. */
export function DialogSandi({ pengguna, tutup }: { pengguna: PenggunaDto | null; tutup: () => void }) {
  return (
    <Dialog open={pengguna !== null} onOpenChange={(terbuka) => (terbuka ? undefined : tutup())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ganti sandi {pengguna ? namaTampil(pengguna) : ""}</DialogTitle>
          <DialogDescription>
            Sandi lama tidak diperlukan. Sampaikan sandi baru ke pemilik akun lewat jalur pribadi.
          </DialogDescription>
        </DialogHeader>
        {pengguna ? <FormSandi key={pengguna.id} pengguna={pengguna} selesai={tutup} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function FormSandi({ pengguna, selesai }: { pengguna: PenggunaDto; selesai: () => void }) {
  const ganti = useSandiPengguna();
  const [pesan, setPesan] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<IsiForm>({
    resolver: joiResolver(skemaForm, opsiJoi),
    defaultValues: { sandiBaru: "", ulangi: "" },
  });

  const simpan = handleSubmit(async ({ sandiBaru }) => {
    setPesan(null);
    try {
      await ganti.mutateAsync({ id: pengguna.id, sandiBaru });
      toast.add({ title: "Sandi diganti", description: namaTampil(pengguna), type: "success" });
      selesai();
    } catch (galat) {
      setPesan(terapkanGalatServer(galat, ["sandiBaru"] as const, (k, isi) => setError(k, { message: isi })));
    }
  });

  return (
    <form onSubmit={simpan} noValidate className="flex flex-col gap-4">
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <Input
        label="Kata sandi baru"
        type="password"
        autoComplete="new-password"
        bantuan={`Minimal ${PANJANG_SANDI_MIN} karakter.`}
        galat={formState.errors.sandiBaru?.message}
        {...register("sandiBaru")}
      />
      <Input
        label="Ulangi kata sandi baru"
        type="password"
        autoComplete="new-password"
        galat={formState.errors.ulangi?.message}
        {...register("ulangi")}
      />
      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" onClick={selesai}>
          Batal
        </Button>
        <Button type="submit" className="h-11" memuat={formState.isSubmitting}>
          {formState.isSubmitting ? "Menyimpan..." : "Simpan sandi"}
        </Button>
      </DialogFooter>
    </form>
  );
}
