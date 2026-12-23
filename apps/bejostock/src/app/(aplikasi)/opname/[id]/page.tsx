import { notFound } from "next/navigation";
import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarDetailOpname } from "@/features/opname/komponen/layar-detail-opname";

type Props = { params: Promise<{ id: string }> };

async function Isi({ params }: Props) {
  const [sesi, { id }] = await Promise.all([wajibSesi(), params]);
  const idOpname = Number(id);
  if (!Number.isInteger(idOpname) || idOpname <= 0) notFound();
  return <LayarDetailOpname id={idOpname} peran={sesi.peran} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/opname/[id]">
      <Isi {...props} />
    </Dijaga>
  );
}
