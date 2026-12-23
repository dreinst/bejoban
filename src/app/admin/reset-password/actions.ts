'use server'

import { destroySession, requireOwner } from '@/lib/auth'
import { buatKodeReset, pakaiKodeReset } from '@/lib/reset-password'
import { catatAktivitas, penggunaDari } from '@/lib/stok/aktivitas'

type HasilReset = { error?: string; berhasil?: true; kode?: string } | null
const usernameDari = (fd: FormData) => String(fd.get('username') ?? '').trim().toLowerCase()

export async function buatKode(_: HasilReset, fd: FormData): Promise<HasilReset> {
  const owner = await requireOwner()
  const username = usernameDari(fd)
  const kode = await buatKodeReset(username)
  if (!kode) return { error: 'Akun aktif tidak ditemukan.' }
  await catatAktivitas({ pengguna: penggunaDari(owner), aksi: 'buat_kode_reset', entitas: 'pengguna', data: { username } })
  return { kode }
}

export async function resetPassword(_: HasilReset, fd: FormData): Promise<HasilReset> {
  const password = String(fd.get('password') ?? '').trim()
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return { error: 'Kata sandi baru harus minimal 8 karakter dan maksimal 72 byte.' }
  }
  if (password !== String(fd.get('konfirmasi') ?? '').trim()) return { error: 'Konfirmasi kata sandi tidak cocok.' }
  const uid = await pakaiKodeReset(usernameDari(fd), String(fd.get('kode') ?? '').trim(), password)
  if (uid === null) return { error: 'Nama pengguna atau kode tidak valid. Minta kode baru jika sudah kedaluwarsa.' }
  await catatAktivitas({ pengguna: penggunaDari({ uid }), aksi: 'pakai_kode_reset', entitas: 'pengguna', data: { id: uid } })
  await destroySession()
  return { berhasil: true }
}
