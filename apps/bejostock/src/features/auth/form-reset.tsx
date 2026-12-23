"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { buatKode, resetPassword } from "./reset-aksi";

export function FormResetPassword() {
  const [hasil, action, pending] = useActionState(resetPassword, null);
  if (hasil?.berhasil) {
    return <p role="status">Kata sandi diganti. <Link href="/masuk" className="underline">Masuk kembali</Link>.</p>;
  }
  return (
    <form action={action} className="grid gap-4">
      <Input label="Nama pengguna" name="username" autoComplete="username" required maxLength={40} />
      <Input label="Kode pemulihan" name="kode" autoComplete="one-time-code" required maxLength={32} />
      <Input label="Kata sandi baru" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
      <Input label="Ulangi kata sandi baru" name="konfirmasi" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
      {hasil?.error && <p role="alert" className="text-sm text-error-fg">{hasil.error}</p>}
      <Button type="submit" memuat={pending} disabled={pending}>{pending ? "Menyimpan…" : "Ganti kata sandi"}</Button>
    </form>
  );
}

export function FormKodeReset() {
  const [hasil, action, pending] = useActionState(buatKode, null);
  return (
    <form action={action} className="grid gap-3">
      <Input label="Nama pengguna" name="username" required maxLength={40} autoComplete="off" />
      <Button type="submit" memuat={pending} disabled={pending}>{pending ? "Membuat…" : "Buat kode pemulihan"}</Button>
      {hasil?.error && <p role="alert" className="text-sm text-error-fg">{hasil.error}</p>}
      {hasil?.kode && (
        <p role="status" className="text-sm">
          Kirim kode ini hanya kepada pemilik akun. Berlaku 30 menit dan hanya bisa dipakai sekali.
          <code className="mt-1 block break-all select-all">{hasil.kode}</code>
        </p>
      )}
    </form>
  );
}
