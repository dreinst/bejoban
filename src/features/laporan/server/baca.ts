import "server-only";
import type { Sesi } from "@/features/auth/peran";
import { db } from "@/lib/db";
import type { FilterLaporan } from "../skema";
import { ambilLaporan } from "./query";

export function bacaLaporan(sesi: Sesi, filter: FilterLaporan) {
  return db.$transaction((tx) => ambilLaporan(tx, sesi, filter), { isolationLevel: "RepeatableRead" });
}
