import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarDashboard } from "@/features/dashboard/komponen/layar-dashboard";
import { ambilDashboard } from "@/features/dashboard/server/query";
import { ringkasanPengajuan } from "@/features/harga/server/query-pengajuan";
import { ringkasanPeringatan } from "@/features/peringatan/server/query";
import { db } from "@/lib/db";

export const metadata = { title: "Dashboard owner | BejoStock" };

async function Isi() {
  const sesi = await wajibSesi();
  const [data, peringatan, pengajuan] = await Promise.all([
    db.$transaction((tx) => ambilDashboard(tx, sesi), { isolationLevel: "RepeatableRead" }),
    ringkasanPeringatan(sesi),
    ringkasanPengajuan(sesi),
  ]);
  return <LayarDashboard data={data} peringatan={peringatan.perCabang} pengajuanMenunggu={pengajuan.menunggu} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/dashboard">
      <Isi />
    </Dijaga>
  );
}
