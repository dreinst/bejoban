// Percakapan di Kotak uji. Keadaan (topik, pertanyaan cabang, cabang diingat) disimpan di cookie peramban owner,
// bukan di tabel percakapan, supaya uji tidak pernah tercampur dengan chat pelanggan sungguhan.
import 'server-only'
import { cookies } from 'next/headers'
import type { Awaiting } from './engine'
import { topikBerlaku, type Topik } from './jumlah'
import type { SesiOngkir } from './ongkir-admin'

export type UjiState = {
  topik: Topik | null
  sampai: string | null // waktu topik dilupakan (ISO)
  awaiting: Awaiting | null
  known: string // cabang yang diingat (slug)
  mulai: number // id catatan uji pertama di percakapan ini, 0 kalau belum ada
  sebagai: string // pengirim yang disimulasikan: '' pelanggan, 'admin:<slug>' admin cabang, 'owner'
  ongkir: SesiOngkir | null // sesi ongkir admin (menunggu nomor lokasi, tujuan, atau barang)
}

const COOKIE = 'bot_uji'
export const UJI_KOSONG: UjiState = { topik: null, sampai: null, awaiting: null, known: '', mulai: 0, sebagai: '', ongkir: null }

function rapikanOngkir(raw: unknown): SesiOngkir | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as SesiOngkir
  if (!['lokasi', 'tujuan', 'barang'].includes(o.tahap) || !o.pesan || typeof o.pesan.tujuan !== 'string') return null
  const places = Array.isArray(o.places) ? o.places.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && typeof p.name === 'string' && typeof p.display === 'string').slice(0, 5) : undefined
  if (o.tahap === 'lokasi' && !places?.length) return null
  return { tahap: o.tahap, pesan: { barang: o.pesan.barang ?? null, banTanpaUkuran: !!o.pesan.banTanpaUkuran, tujuan: o.pesan.tujuan.slice(0, 160), asal: String(o.pesan.asal ?? '').slice(0, 40), jumlah: typeof o.pesan.jumlah === 'number' ? o.pesan.jumlah : null }, cari: typeof o.cari === 'string' ? o.cari.slice(0, 160) : undefined, places }
}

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
    sebagai: typeof r.sebagai === 'string' && /^(admin:[a-z0-9-]{1,40}|owner)$/.test(r.sebagai) ? r.sebagai : '',
    ongkir: rapikanOngkir(r.ongkir),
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
