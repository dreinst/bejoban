import { AksesDitolak } from "@/features/auth/akses-ditolak";
import { Dijaga } from "@/features/auth/dijaga";
import { catatAktivitas } from "@/features/auth/log";
import { bolehBukaHalaman, cariHalaman } from "@/features/auth/peran";
import { wajibSesi } from "@/features/auth/sesi";

// Tujuan rewrite proxy saat peran tidak boleh membuka suatu alamat (status 403, alamat di browser tetap).
type Props = { searchParams: Promise<{ dari?: string }> };

async function Isi({ searchParams }: Props) {
  const { dari } = await searchParams;
  const jalur = typeof dari === "string" && cariHalaman(dari) ? dari : undefined;
  const sesi = await wajibSesi();
  if (jalur && !bolehBukaHalaman(sesi, jalur)) {
    await catatAktivitas(sesi.uid, "akses_ditolak", "halaman", { jalur });
  }
  return <AksesDitolak jalur={jalur} />;
}

export default function Halaman(props: Props) {
  return (
    <Dijaga jalur="/akses-ditolak">
      <Isi {...props} />
    </Dijaga>
  );
}
