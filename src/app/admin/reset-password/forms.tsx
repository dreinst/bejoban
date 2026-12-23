'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { FormGrid, TextField } from '@/components/admin/field'
import { buatKode, resetPassword } from './actions'

export function FormResetPassword() {
  const [hasil, action, pending] = useActionState(resetPassword, null)
  if (hasil?.berhasil) {
    return <p role="status">Kata sandi diganti. <Link className="underline" href="/admin/login">Masuk kembali</Link>.</p>
  }
  return (
    <form action={action}>
      <FormGrid cols={1}>
        <TextField label="Nama pengguna" name="username" autoComplete="username" required maxLength={40} />
        <TextField label="Kode pemulihan" name="kode" autoComplete="one-time-code" required maxLength={32} />
        <TextField label="Kata sandi baru" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
        <TextField label="Ulangi kata sandi baru" name="konfirmasi" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
      </FormGrid>
      {hasil?.error && <p role="alert" className="mt-3 text-sm text-red-600">{hasil.error}</p>}
      <button disabled={pending} className="adm-btn adm-btn-lg mt-5 w-full">{pending ? 'Menyimpan…' : 'Ganti kata sandi'}</button>
    </form>
  )
}

export function FormKodeReset({ username }: { username: string }) {
  const [hasil, action, pending] = useActionState(buatKode, null)
  return (
    <form action={action} className="mt-5 border-t border-line pt-5">
      <input type="hidden" name="username" value={username} />
      <button disabled={pending} className="adm-btn adm-btn-line">{pending ? 'Membuat…' : 'Buat kode pemulihan'}</button>
      {hasil?.error && <p role="alert" className="mt-2 text-sm text-red-600">{hasil.error}</p>}
      {hasil?.kode && (
        <p role="status" className="mt-2 text-sm">
          Kirim kode ini hanya kepada pemilik akun. Berlaku 30 menit dan hanya bisa dipakai sekali.
          <code className="mt-1 block break-all select-all">{hasil.kode}</code>
        </p>
      )}
    </form>
  )
}
