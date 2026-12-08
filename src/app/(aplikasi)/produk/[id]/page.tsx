import { notFound } from "next/navigation";
import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarDetailProduk } from "@/features/produk/komponen/layar-detail-produk";

type Props = { params: Promise<{ id: string }> };

async function Isi({ params }: Props) {
  const [sesi, { id }] = await Promise.all([wajibSesi(), params]);
  const idProduk = Number(id);
  if (!Number.isInteger(idProduk) || idProduk <= 0) notFound();
  return <LayarDetailProduk id={idProduk} peran={sesi.peran} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/produk/[id]">
      <Isi {...props} />
    </Dijaga>
  );
}
