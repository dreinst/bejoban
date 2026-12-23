import { cn } from "@/lib/utils";
import { KELAS_PUTAR, putarDiTengah, SUDUT_PENUH, urutanSampai } from "./geometri";
import { LapisVelg } from "./velg";

/*
 * Ban mobil untuk halaman masuk, tiga lapis: ban + cakram rem (berputar), velg (berputar), kaliper (diam, paling atas).
 * Kaliper yang diam di atas velg yang berputar membuat putarannya terasa, seperti mobil yang melaju.
 */

const JUMLAH_LUBANG_CAKRAM = 24;
const JARI_JARI_LUBANG_CAKRAM = 39;

function LapisBanDanCakram() {
  const langkahLubang = SUDUT_PENUH / JUMLAH_LUBANG_CAKRAM;
  return (
    <svg viewBox="0 0 200 200" className={KELAS_PUTAR}>
      {/* Karet ban tebal (r 60–98) dengan alur tapak di tepi luar. */}
      <circle cx="100" cy="100" r="79" strokeWidth="38" className="stroke-white/[0.07]" />
      <circle cx="100" cy="100" r="95" strokeWidth="7" strokeDasharray="7 5" className="stroke-sidebar" />
      <circle cx="100" cy="100" r="72" strokeWidth="1.5" className="stroke-white/10" />
      {/* Cakram rem berlubang. */}
      <circle cx="100" cy="100" r="46" strokeWidth="1" className="fill-white/[0.05] stroke-white/15" />
      <circle cx="100" cy="100" r="30" strokeWidth="1" className="stroke-white/10" />
      <g className="fill-sidebar">
        {urutanSampai(JUMLAH_LUBANG_CAKRAM).map((urutan) => (
          <circle
            key={urutan}
            cx="100"
            cy={100 - JARI_JARI_LUBANG_CAKRAM}
            r="1.3"
            transform={putarDiTengah(urutan * langkahLubang)}
          />
        ))}
      </g>
    </svg>
  );
}

function LapisKaliper() {
  return (
    <svg viewBox="0 0 200 200" className="absolute inset-0 size-full fill-none">
      {/* Bentuk kaliper: potongan cincin r 40–55, sudut 207°–243°. Sisi luarnya menempel ke garis oranye velg
          (r 55,5) supaya keduanya terlihat menyatu tanpa celah. */}
      <path
        d="M51 75 A55 55 0 0 1 75 51 L81.8 64.4 A40 40 0 0 0 64.4 81.8 Z"
        strokeWidth="3"
        strokeLinejoin="round"
        className="fill-accent stroke-accent"
      />
      <path d="M56.7 75 A50 50 0 0 1 75 56.7" strokeWidth="1.2" strokeLinecap="round" className="stroke-white/50" />
      <circle cx="62.5" cy="75" r="1.6" className="fill-accent-edge" />
      <circle cx="75" cy="62.5" r="1.6" className="fill-accent-edge" />
    </svg>
  );
}

/** Ban dan velg yang berputar sangat pelan; diam bila pengguna memilih mengurangi animasi. */
export function RodaBan({ className }: { className?: string }): React.ReactElement {
  return (
    <div aria-hidden className={cn("absolute", className)}>
      <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,var(--color-accent)_0%,transparent_70%)] opacity-25 blur-2xl" />
      <LapisBanDanCakram />
      <LapisVelg />
      {/* Kaliper oranye di lapisan paling atas supaya warna brand selalu terlihat utuh. */}
      <LapisKaliper />
    </div>
  );
}
