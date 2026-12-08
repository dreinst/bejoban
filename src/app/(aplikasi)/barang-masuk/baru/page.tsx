import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { FormBarangMasuk } from "@/features/barang-masuk/komponen/form-barang-masuk";
import { cabangUntukSesi } from "@/features/barang-masuk/server/cabang";

type Props = { searchParams: Promise<{ produkId?: string | string[] }> };

/** `?produkId=` dari kartu peringatan stok: baris pertama langsung terisi produk itu. */
function bacaProdukAwal(nilai: string | string[] | undefined): number | null {
  if (typeof nilai !== "string") return null;
  const id = Number(nilai);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

async function Isi({ searchParams }: Props) {
  const [sesi, query] = await Promise.all([wajibSesi(), searchParams]);
  const cabang = await cabangUntukSesi(sesi);
  return <FormBarangMasuk peran={sesi.peran} cabang={cabang} produkAwal={bacaProdukAwal(query.produkId)} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/barang-masuk/baru">
      <Isi {...props} />
    </Dijaga>
  );
}
