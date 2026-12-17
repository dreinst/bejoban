import { Dijaga } from "@/features/auth/dijaga";
import { labelPeran, namaTampil } from "@/features/auth/peran";
import { wajibSesi } from "@/features/auth/sesi";
import { FormSandiSendiri } from "@/features/pengguna/komponen/form-sandi-sendiri";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";

export const metadata = { title: "Akun saya | BejoStock" };

async function Isi() {
  const sesi = await wajibSesi();
  const baris = [
    ["Nama", namaTampil(sesi)],
    ["Username", sesi.username],
    ["Peran", labelPeran(sesi.peran, sesi.namaCabang)],
  ];
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul="Akun saya" keterangan="Nama, peran, dan cabang diatur owner di halaman Kelola pengguna." />
      <dl className="grid gap-3 rounded-lg border border-border-default bg-surface p-4 sm:grid-cols-3">
        {baris.map(([label, nilai]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-style-body-s text-fg-muted">{label}</dt>
            <dd className="truncate text-style-body-m-strong">{nilai}</dd>
          </div>
        ))}
      </dl>
      <section className="flex flex-col gap-4">
        <h2 className="text-style-h3">Ganti kata sandi</h2>
        <FormSandiSendiri />
      </section>
    </main>
  );
}

export default function Halaman() {
  return (
    <Dijaga jalur="/akun">
      <Isi />
    </Dijaga>
  );
}
