import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { LayarDashboard } from "@/features/dashboard/komponen/layar-dashboard";
import { ambilDashboard } from "@/features/dashboard/server/query";
import { db } from "@/lib/db";

export const metadata = { title: "Dashboard owner | BejoStock" };

async function Isi() {
  const sesi = await wajibSesi();
  const data = await db.$transaction((tx) => ambilDashboard(tx, sesi), { isolationLevel: "RepeatableRead" });
  return <LayarDashboard data={data} />;
}

export default function Halaman() {
  return (
    <Dijaga jalur="/dashboard">
      <Isi />
    </Dijaga>
  );
}
