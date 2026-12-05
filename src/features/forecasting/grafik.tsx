import { tanggalPendek } from "@/lib/format";
import { selisihHari, type TitikDeret } from "./hitung";

type Props = {
  deret: TitikDeret[];
  musim: { mulai: string; akhir: string; keterangan: string }[];
  hariIni: string;
};

function puncakRapi(n: number): number {
  if (n <= 5) return 5;
  const langkah = n <= 20 ? 5 : n <= 50 ? 10 : n <= 200 ? 25 : 100;
  return Math.ceil(n / langkah) * langkah;
}

/**
 * Satu SVG grafik. `lebar` dan `teks` berbeda untuk desktop dan HP supaya tulisan tetap terbaca
 * (SVG diskalakan ke lebar wadah).
 */
function Svg({ deret, musim, hariIni, lebar, tinggi, teks, labelSetiap }: Props & { lebar: number; tinggi: number; teks: number; labelSetiap: number }) {
  const kiri = teks * 3;
  const kanan = 10;
  const atas = teks * 2;
  const bawah = teks * 2.4;
  const lebarPlot = lebar - kiri - kanan;
  const tinggiPlot = tinggi - atas - bawah;
  const n = deret.length;
  const langkah = n > 1 ? lebarPlot / (n - 1) : 0;
  const x = (i: number) => kiri + i * langkah;
  const puncak = puncakRapi(Math.max(1, ...deret.flatMap((d) => [d.aktual ?? 0, d.prediksi ?? 0, d.atas ?? 0])));
  const y = (v: number) => atas + tinggiPlot - (v / puncak) * tinggiPlot;
  const indeks = new Map(deret.map((d, i) => [d.minggu, i]));
  const awal = deret[0]?.minggu;
  const xTanggal = (iso: string) => (awal ? kiri + (selisihHari(awal, iso) / 7) * langkah : kiri);

  const titikAktual = deret.flatMap((d, i) => (d.aktual === null ? [] : [{ i, v: d.aktual }]));
  const terakhirAktual = titikAktual[titikAktual.length - 1];
  const masaDepan = deret.flatMap((d, i) =>
    d.prediksi === null || (terakhirAktual && i <= terakhirAktual.i) ? [] : [{ i, v: d.prediksi, bawah: d.bawah, atas: d.atas }],
  );
  const garisPrediksi = [...(terakhirAktual ? [terakhirAktual] : []), ...masaDepan];
  const pita = masaDepan.filter((t) => t.bawah !== null && t.atas !== null);
  const garisSumbu = [0, puncak / 3, (2 * puncak) / 3, puncak].map((v) => Math.round(v));
  const xHariIni = xTanggal(hariIni);
  const tampilHariIni = awal && hariIni >= awal && indeks.size > 0 && xHariIni <= kiri + lebarPlot;

  return (
    <svg viewBox={`0 0 ${lebar} ${tinggi}`} className="h-auto w-full" role="img" aria-label="Grafik penjualan aktual dan prediksi per minggu">
      {musim.map((m) => {
        const x1 = Math.max(kiri, xTanggal(m.mulai) - langkah / 2);
        const x2 = Math.min(kiri + lebarPlot, xTanggal(m.akhir) + langkah / 2);
        if (x2 <= x1) return null;
        return (
          <g key={m.mulai}>
            <rect x={x1} y={atas} width={x2 - x1} height={tinggiPlot} fill="var(--color-surface-subtle)" />
            <text x={x1 + 4} y={atas + teks} fontSize={teks} fill="var(--color-fg-muted)">
              {m.keterangan}
            </text>
          </g>
        );
      })}
      {garisSumbu.map((v) => (
        <g key={v}>
          <line x1={kiri} x2={kiri + lebarPlot} y1={y(v)} y2={y(v)} stroke="var(--color-border-default)" strokeWidth={1} />
          <text x={kiri - 6} y={y(v) + teks / 3} fontSize={teks} textAnchor="end" fill="var(--color-fg-muted)">
            {v}
          </text>
        </g>
      ))}
      {pita.length > 1 ? (
        <path
          d={`M ${pita.map((t) => `${x(t.i)} ${y(t.atas!)}`).join(" L ")} L ${[...pita]
            .reverse()
            .map((t) => `${x(t.i)} ${y(t.bawah!)}`)
            .join(" L ")} Z`}
          fill="var(--color-accent)"
          fillOpacity={0.18}
        />
      ) : null}
      {titikAktual.length > 1 ? (
        <polyline
          points={titikAktual.map((t) => `${x(t.i)},${y(t.v)}`).join(" ")}
          fill="none"
          stroke="var(--color-fg)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ) : null}
      {garisPrediksi.length > 1 ? (
        <polyline
          points={garisPrediksi.map((t) => `${x(t.i)},${y(t.v)}`).join(" ")}
          fill="none"
          stroke="var(--color-orange-700)"
          strokeWidth={2}
          strokeDasharray="5 4"
          strokeLinejoin="round"
        />
      ) : null}
      {tampilHariIni ? (
        <g>
          <line x1={xHariIni} x2={xHariIni} y1={atas} y2={atas + tinggiPlot} stroke="var(--color-fg-muted)" strokeWidth={1} />
          <text x={xHariIni + 4} y={atas + tinggiPlot - 6} fontSize={teks} fontWeight={700} fill="var(--color-fg)">
            Hari ini, {tanggalPendek(`${hariIni}T05:00:00Z`)}
          </text>
        </g>
      ) : null}
      {deret.map((d, i) =>
        i % labelSetiap === 0 || i === n - 1 ? (
          <text
            key={d.minggu}
            x={x(i)}
            y={tinggi - bawah / 3}
            fontSize={teks}
            textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fill="var(--color-fg-muted)"
          >
            {tanggalPendek(`${d.minggu}T05:00:00Z`)}
          </text>
        ) : null,
      )}
    </svg>
  );
}

export function GrafikProyeksi(props: Props) {
  if (props.deret.length < 2) {
    return <p className="py-10 text-center text-style-body-s text-fg-muted">Belum ada deret mingguan untuk pilihan ini.</p>;
  }
  const n = props.deret.length;
  return (
    <>
      <div className="hidden md:block">
        <Svg {...props} lebar={1040} tinggi={300} teks={11} labelSetiap={Math.max(1, Math.ceil(n / 14))} />
      </div>
      <div className="md:hidden">
        <Svg {...props} lebar={360} tinggi={220} teks={10} labelSetiap={Math.max(1, Math.ceil(n / 5))} />
      </div>
    </>
  );
}

export function LegendaGrafik() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-fg-muted">
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-4 bg-fg" />
        Aktual
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-0 w-4 border-t-2 border-dashed border-orange-700" />
        Prediksi
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-sm bg-accent/20" />
        Rentang 80 persen
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-sm border border-border-default bg-surface-subtle" />
        Musim libur
      </li>
    </ul>
  );
}

