import { notFound } from "next/navigation";
import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarDetailPengajuan } from "@/features/harga/komponen/layar-detail-pengajuan";

type Props = { params: Promise<{ id: string }> };

async function Isi({ params }: Props) {
  const [sesi, { id }] = await Promise.all([wajibSesi(), params]);
  const idPengajuan = Number(id);
  if (!Number.isInteger(idPengajuan) || idPengajuan <= 0) notFound();
  return <LayarDetailPengajuan id={idPengajuan} peran={sesi.peran} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/harga/[id]">
      <Isi {...props} />
    </Dijaga>
  );
}
