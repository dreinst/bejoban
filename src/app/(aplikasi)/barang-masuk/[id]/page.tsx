import { notFound } from "next/navigation";
import { Dijaga } from "@/features/auth/dijaga";
import { LayarDetailBarangMasuk } from "@/features/barang-masuk/komponen/layar-detail-barang-masuk";

type Props = { params: Promise<{ id: string }> };

async function Isi({ params }: Props) {
  const { id } = await params;
  const idDokumen = Number(id);
  if (!Number.isInteger(idDokumen) || idDokumen <= 0) notFound();
  return <LayarDetailBarangMasuk id={idDokumen} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/barang-masuk/[id]">
      <Isi {...props} />
    </Dijaga>
  );
}
