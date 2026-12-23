import Link from 'next/link'
import { FormResetPassword } from './forms'

export const metadata = { title: 'Reset kata sandi | Bejo Ban' }

export default function ResetPassword() {
  return (
    <main className="grid min-h-screen place-items-center bg-ink p-4">
      <div className="card-l w-full max-w-sm p-7">
        <h1 className="font-display text-xl font-extrabold text-ink">Reset kata sandi</h1>
        <p className="mb-6 mt-1 text-sm text-mute">Masukkan kode pemulihan yang diberikan owner.</p>
        <FormResetPassword />
        <Link href="/admin/login" className="mt-4 inline-block text-sm underline">Kembali ke halaman masuk</Link>
      </div>
    </main>
  )
}
