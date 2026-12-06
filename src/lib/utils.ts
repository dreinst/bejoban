import { createCn } from "cn/config";

/** Nama text style dari Figma (lihat `@layer utilities` di globals.css). */
const textStyle = [
  "display",
  "h1",
  "h2",
  "h3",
  "h4",
  "body-l",
  "body-m",
  "body-m-strong",
  "body-s",
  "caption",
  "caption-strong",
  "label-kolom",
  "label-tombol",
  "label-tombol-s",
  "label-tombol-l",
  "angka-kpi",
  "angka-total",
  "angka-tabel",
];

/**
 * Gabung className dan buang class Tailwind yang saling menimpa (dipakai komponen shadcn).
 * `text-style-*` didaftarkan sebagai grup sendiri; tanpa ini `cn` menganggapnya warna teks dan
 * membuangnya saat bertemu `text-fg` dan sejenisnya. Text style menimpa ukuran, tinggi baris,
 * tebal, dan jenis huruf, jadi ia bentrok dengan grup-grup itu.
 */
export const cn = createCn<"text-style">({
  extend: {
    classGroups: {
      "text-style": [{ "text-style": textStyle }],
      shadow: [{ shadow: ["kartu", "tombol", "melayang", "dialog", "drawer", "bar-bawah"] }],
    },
    conflictingClassGroups: {
      "text-style": ["font-size", "leading", "font-weight", "font-family"],
      "font-size": ["text-style"],
    },
  },
});
