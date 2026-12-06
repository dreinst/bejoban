import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { FormAjukanHarga } from "@/features/harga/komponen/form-ajukan-harga";

type Props = { searchParams: Promise<{ produkId?: string }> };

/** ?produkId= mengisi produk lebih dulu, misalnya dari halaman detail produk. */
function bacaProdukAwal(nilai: string | undefined): number | null {
  const id = Number(nilai);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function Isi({ searchParams }: Props) {
  const [sesi, { produkId }] = await Promise.all([wajibSesi(), searchParams]);
  return <FormAjukanHarga peran={sesi.peran} produkAwal={bacaProdukAwal(produkId)} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/harga/ajukan">
      <Isi {...props} />
    </Dijaga>
  );
}
