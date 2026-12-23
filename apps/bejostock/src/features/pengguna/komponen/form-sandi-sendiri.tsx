"use client";

import { joiResolver } from "@hookform/resolvers/joi";
import Joi from "joi";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { terapkanGalatServer } from "@/features/produk/komponen/galat-form";
import { opsiJoi } from "@/lib/api";
import { useSandiSendiri } from "../hooks";
import { PANJANG_SANDI_MIN, skemaSandiSendiri } from "../skema";

type IsiForm = { sandiLama: string; sandiBaru: string; ulangi: string };

const skemaForm = Joi.object<IsiForm>({
  sandiLama: skemaSandiSendiri.extract("sandiLama"),
  sandiBaru: skemaSandiSendiri.extract("sandiBaru"),
  ulangi: Joi.any().valid(Joi.ref("sandiBaru")).required().messages({ "any.only": "Kata sandi tidak sama" }),
});

const KOSONG: IsiForm = { sandiLama: "", sandiBaru: "", ulangi: "" };

/** Ganti sandi sendiri untuk semua peran. Sesi tetap berjalan sesudah sandi diganti. */
export function FormSandiSendiri() {
  const ganti = useSandiSendiri();
  const [pesan, setPesan] = useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState } = useForm<IsiForm>({
    resolver: joiResolver(skemaForm, opsiJoi),
    defaultValues: KOSONG,
  });

  const simpan = handleSubmit(async ({ sandiLama, sandiBaru }) => {
    setPesan(null);
    try {
      await ganti.mutateAsync({ sandiLama, sandiBaru });
      toast.add({ title: "Sandi diganti", description: "Pakai sandi baru saat masuk berikutnya.", type: "success" });
      reset(KOSONG);
    } catch (galat) {
      setPesan(
        terapkanGalatServer(galat, ["sandiLama", "sandiBaru"] as const, (k, isi) => setError(k, { message: isi })),
      );
    }
  });

  return (
    <form onSubmit={simpan} noValidate className="flex max-w-md flex-col gap-4">
      {pesan ? (
        <Alert variant="destructive">
          <AlertDescription>{pesan}</AlertDescription>
        </Alert>
      ) : null}
      <Input
        label="Kata sandi lama"
        type="password"
        autoComplete="current-password"
        galat={formState.errors.sandiLama?.message}
        {...register("sandiLama")}
      />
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
      <Button type="submit" className="h-11 w-full sm:w-fit" memuat={formState.isSubmitting}>
        {formState.isSubmitting ? "Menyimpan..." : "Simpan sandi baru"}
      </Button>
    </form>
  );
}
