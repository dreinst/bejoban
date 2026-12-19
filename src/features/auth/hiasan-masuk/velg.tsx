import { KELAS_PUTAR, putarDiTengah, SUDUT_PENUH, urutanSampai } from "./geometri";

/*
 * Velg balap enam jari: jari lurus tebal hitam doff bergaris tepi abu sangat tua, bibir velg gelap bergaris oranye.
 * Warnanya sengaja hitam dan oranye supaya menyatu dengan kaliper, tombol Masuk, dan warna brand Bejo Ban.
 */

const JUMLAH_JARI = 6;
const ID_GUNMETAL = "velg-gunmetal";

// Satu jari dari hub ke bibir velg, sedikit melebar dan ujungnya melengkung mengikuti bibir velg.
const BENTUK_JARI = "M95 82 L92.5 52 Q100 49 107.5 52 L105 82 Z";

function Gradasi() {
  return (
    <defs>
      <linearGradient id={ID_GUNMETAL} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--color-gray-700)" }} />
        <stop offset="1" style={{ stopColor: "var(--color-gray-900)" }} />
      </linearGradient>
    </defs>
  );
}

// Hub polos tanpa baut roda supaya bagian tengah bersih dan logo "B" jadi satu-satunya fokus.
function Hub() {
  return (
    <>
      <circle cx="100" cy="100" r="17" strokeWidth="1.5" fill={`url(#${ID_GUNMETAL})`} className="stroke-gray-800" />
      <circle cx="100" cy="100" r="7" strokeWidth="1" className="fill-gray-900 stroke-gray-800" />
      <text x="100" y="102.5" textAnchor="middle" className="fill-accent font-display text-[7px] font-extrabold">
        B
      </text>
    </>
  );
}

export function LapisVelg(): React.ReactElement {
  const langkahJari = SUDUT_PENUH / JUMLAH_JARI;
  return (
    <svg viewBox="0 0 200 200" className={KELAS_PUTAR}>
      <Gradasi />
      {/* Bibir velg gelap tanpa garis tepi luar, dengan garis oranye di dalam. */}
      <circle cx="100" cy="100" r="57" strokeWidth="7" className="stroke-gray-850" />
      <circle cx="100" cy="100" r="55.5" strokeWidth="1.4" className="stroke-accent" />
      <g strokeWidth="0.8" strokeLinejoin="round" className="fill-gray-850 stroke-gray-800">
        {urutanSampai(JUMLAH_JARI).map((urutan) => (
          <path key={urutan} d={BENTUK_JARI} transform={putarDiTengah(urutan * langkahJari)} />
        ))}
      </g>
      <Hub />
    </svg>
  );
}
