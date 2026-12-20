import { Dijaga } from "@/features/auth/dijaga";
import { wajibSesi } from "@/features/auth/sesi";
import { bacaLog, bacaPilihanLog } from "@/features/log/server/baca";
import { skemaLog } from "@/features/log/skema";
import { LayarLog } from "@/features/log/komponen/layar-log";
import { KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { opsiJoi } from "@/lib/api";
import { tanggalWIB } from "@/lib/waktu";

export const metadata = { title: "Log aktivitas | BejoStock" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Isi({ searchParams }: Props) {
  const [sesi, param] = await Promise.all([wajibSesi(), searchParams]);
  const hariIni = tanggalWIB(new Date());
  const satu = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
  const input = { dari: satu(param.dari) ?? `${hariIni.slice(0, 8)}01`, sampai: satu(param.sampai) ?? hariIni,
    penggunaId: satu(param.penggunaId) ?? "", aksi: satu(param.aksi) ?? "",
    status: satu(param.status) ?? "", jalur: satu(param.jalur) ?? "", halaman: satu(param.halaman) };
  const { value: filter, error } = skemaLog.validate(input, opsiJoi);
  const [daftar, pilihan] = await Promise.all([error ? null : bacaLog(sesi, filter), bacaPilihanLog(sesi)]);
  return <main className="flex flex-col gap-6 p-4 md:p-8">
    <KepalaHalaman judul="Log aktivitas" keterangan="Telusuri aktivitas akun, perubahan data dan galat HTTP." />
    <LayarLog input={error ? input : {
      ...input, penggunaId: filter.penggunaId ? String(filter.penggunaId) : "", aksi: filter.aksi ?? "",
      status: filter.status ?? "", jalur: filter.jalur ?? "",
    }} pilihan={pilihan} daftar={daftar}
      galat={error ? error.details.map((d) => d.message).join(" ") : null} />
  </main>;
}

export default function Halaman(props: Props) {
  return <Dijaga jalur="/log"><Isi {...props} /></Dijaga>;
}
