// Percakapan di Kotak uji. Keadaan (topik, pertanyaan cabang, cabang diingat) disimpan di cookie peramban owner,
// bukan di tabel percakapan, supaya uji tidak pernah tercampur dengan chat pelanggan sungguhan.
import 'server-only'
import { cookies } from 'next/headers'
import type { Awaiting } from './engine'
import { topikBerlaku, type Topik } from './jumlah'

export type UjiState = {
  topik: Topik | null
  sampai: string | null // waktu topik dilupakan (ISO)
  awaiting: Awaiting | null
  known: string // cabang yang diingat (slug)
  mulai: number // id catatan uji pertama di percakapan ini, 0 kalau belum ada
}

const COOKIE = 'bot_uji'
export const UJI_KOSONG: UjiState = { topik: null, sampai: null, awaiting: null, known: '', mulai: 0 }

// Isi cookie bisa diubah dari peramban, jadi bentuknya dicek. Yang tidak cocok dianggap percakapan baru.
export function rapikanUji(raw: unknown, now: Date): UjiState {
  if (!raw || typeof raw !== 'object') return { ...UJI_KOSONG }
  const r = raw as Record<string, unknown>
  const sampai = typeof r.sampai === 'string' ? r.sampai : null
  const t = r.topik as Topik | null
  const topikOk =
    !!t && Array.isArray(t.ukuran) && Array.isArray(t.items) && t.items.every((i) => i && typeof i.merek === 'string' && typeof i.ukuran === 'string' && typeof i.label === 'string')
  const berlaku = topikOk && !!sampai && topikBerlaku(new Date(sampai), now)
  const a = r.awaiting as Awaiting | null
  const awaitingOk = !!a && typeof a.text === 'string' && ['serah', 'ganti', 'stok', 'jumlah'].includes(a.action)
  return {
    topik: berlaku ? { ukuran: t!.ukuran.map(String), items: t!.items, jumlah: typeof t!.jumlah === 'number' ? t!.jumlah : null, tahap: t!.tahap === 'merek' || t!.tahap === 'dipilih' ? t!.tahap : 'jumlah' } : null,
    sampai: berlaku ? sampai : null,
    awaiting: awaitingOk ? { action: a!.action, text: a!.text.slice(0, 500) } : null,
    known: typeof r.known === 'string' ? r.known.slice(0, 40) : '',
    mulai: Number.isInteger(r.mulai) ? (r.mulai as number) : 0,
  }
}

export async function bacaUji(now = new Date()): Promise<UjiState> {
  const v = (await cookies()).get(COOKIE)?.value
  if (!v) return { ...UJI_KOSONG }
  try {
    return rapikanUji(JSON.parse(v), now)
  } catch {
    return { ...UJI_KOSONG }
  }
}

export async function simpanUji(s: UjiState) {
  ;(await cookies()).set(COOKIE, JSON.stringify(s), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin',
    maxAge: 60 * 60 * 6,
  })
}

export async function hapusUji() {
  ;(await cookies()).delete({ name: COOKIE, path: '/admin' })
}
