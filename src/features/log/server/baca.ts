import "server-only";
import { db } from "@/lib/db";
import type { Sesi } from "@/features/auth/peran";
import type { FilterLog } from "../skema";
import { ambilLog, pilihanLog } from "./query";

export function bacaLog(sesi: Sesi, filter: FilterLog) {
  return db.$transaction((tx) => ambilLog(tx, sesi, filter), { isolationLevel: "RepeatableRead" });
}

export function bacaPilihanLog(sesi: Sesi) {
  return pilihanLog(db, sesi);
}
