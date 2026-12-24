import { redirect } from "next/navigation";

/** Cadangan: proxy sudah mengarahkan "/" ke beranda peran, atau ke halaman masuk kalau belum ada sesi. */
export default function Beranda() {
  redirect("/masuk");
}
