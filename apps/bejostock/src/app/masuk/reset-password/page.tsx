import Link from "next/link";
import { FormResetPassword } from "@/features/auth/form-reset";

export const metadata = { title: "Reset kata sandi | BejoStock" };

export default function ResetPassword() {
  return (
    <main className="grid min-h-dvh place-items-center bg-page p-4">
      <div className="w-full max-w-sm rounded-xl border border-border-default bg-surface p-6">
        <h1 className="mb-2 text-style-h1">Reset kata sandi</h1>
        <p className="mb-5 text-style-body-m text-fg-muted">Masukkan kode pemulihan yang diberikan owner.</p>
        <FormResetPassword />
        <Link href="/masuk" className="mt-4 inline-block text-sm underline">Kembali ke halaman masuk</Link>
      </div>
    </main>
  );
}
