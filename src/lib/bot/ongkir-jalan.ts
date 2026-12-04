// Ongkir lewat chat untuk admin: memakai kalkulator dan pencarian lokasi yang sama dengan menu Ongkir.
// Pencarian lokasi, tarif, dan pengaturan bisa diganti lewat `deps` supaya tes tidak memakai jaringan.
import { db } from '../db'
import { renderTemplate } from '../text/template'
import { calcQuote, normCity } from '../ongkir/calc'
import { dbRateSource, loadShippingSettings } from '../ongkir/db-source'
import { CARRIERS, CARRIER_LABEL, SAMPLE_LABEL, type Quote, type QuoteInput, type RateSource, type ShippingSettings } from '../ongkir/types'
import { searchPlaces, type SearchResult } from '../geo/search'
import { PRECISION_LABEL } from '../geo/address'
import { matchCity } from '../geo/match'
import { distanceKm } from '../geo/distance'
import { pilihanUnik } from '../geo/pilihan'
import type { Place } from '../geo/types'
import type { BotBranch } from './branch'
import type { Templates } from './templates'
import { cabangAdmin, type BotSettings } from './policy'
import { SESI_ONGKIR_MENIT, gabungPesan, isOngkir, kurangnya, nomorLokasi, parseOngkir, tampakLokasi, teksBarang, type PesanOngkir, type SesiOngkir } from './ongkir-admin'

export type OngkirDeps = {
  cari?: (q: string) => Promise<SearchResult>
  tarif?: RateSource
  ongkir?: ShippingSettings
}
export type HasilOngkir = { reply: string; sesi: SesiOngkir | null; reason: string }

export const BATAS_CARI_MS = 20_000
const MAKS_PILIHAN = 5

// Satu pencarian per pesan (bertingkat di dalam searchPlaces, memakai cache GeoCache), dengan batas waktu keseluruhan.
async function cariDenganBatas(q: string): Promise<SearchResult> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const batas = new Promise<never>((_, tolak) => {
    timer = setTimeout(() => tolak(new Error('batas waktu pencarian lokasi habis')), BATAS_CARI_MS)
  })
  try {
    return await Promise.race([searchPlaces(q), batas])
  } finally {
    clearTimeout(timer)
  }
}

const labelCabang = (name: string) => name.replace(/\s*\(.*\)\s*/, '').trim()
const kg = (n: number) => String(n).replace('.', ',')
const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID')

// Satu baris per ekspedisi, tanpa rincian hitungan. Berat ditulis di baris hanya kalau berbeda antarekspedisi.
function barisEkspedisi(q: Quote, denganBerat: boolean): string {
  const nama = CARRIER_LABEL[q.carrier]
  if (q.status === 'NO_RATE') return `${nama}: tarif belum diisi`
  if (q.status === 'NO_PACK') return `${nama}: ukuran kemasan ring ini belum diisi`
  const rinci = [q.etaDays ? `${q.etaDays} hari` : '', denganBerat ? `${kg(q.billedKg)} kg` : ''].filter(Boolean).join(', ')
  return `${nama}: ${rp(q.total)}${rinci ? ` (${rinci})` : ''}${q.isSample ? ` (${SAMPLE_LABEL})` : ''}`
}
// Tempat disimpan ringkas di sesi (cookie Kotak uji punya batas ukuran).
const ringkas = (p: Place): Place => ({ ...p, display: p.display.slice(0, 160), name: p.name.slice(0, 80) })

type Konteks = { text: string; pengirim: string; settings: BotSettings; branches: BotBranch[]; templates: Templates; sesi: SesiOngkir | null }

// Jawab pesan ongkir dari admin. Null kalau pesan ini bukan soal ongkir (pemanggil lalu memakai alur biasa dan membuang sesi).
export async function jawabOngkirAdmin(k: Konteks, deps: OngkirDeps = {}): Promise<HasilOngkir | null> {
  const { text, sesi, templates: tpl } = k
  const ongkir = isOngkir(text)
  let pesan: PesanOngkir
  if (sesi && !ongkir) {
    if (sesi.tahap === 'lokasi' && sesi.places?.length) {
      const n = nomorLokasi(text, sesi.places.length)
      if (!n) return null
      return hitung(k, sesi.pesan, sesi.places[n - 1], '', deps, `admin memilih lokasi nomor ${n}`)
    }
    if (sesi.tahap === 'tujuan') {
      if (!tampakLokasi(text)) return null
      pesan = gabungPesan(sesi.pesan, parseOngkir(`ke ${text}`, k.branches))
    } else if (sesi.tahap === 'barang') {
      const b = parseOngkir(text, k.branches)
      if (!b.barang && !b.banTanpaUkuran) return null
      pesan = gabungPesan(sesi.pesan, b)
    } else return null
  } else if (ongkir) {
    pesan = parseOngkir(text, k.branches)
    // Pesan ongkir lanjutan ("ongkir ke malang" sesudah ditanya tujuan) melengkapi sesi yang masih menunggu.
    if (sesi && sesi.tahap !== 'lokasi') pesan = gabungPesan(sesi.pesan, pesan)
  } else return null

  const kurang = kurangnya(pesan)
  if (kurang) {
    return { reply: renderTemplate(tpl.ongkirKurang, { pertanyaan: kurang }), sesi: { tahap: pesan.barang ? 'tujuan' : 'barang', pesan }, reason: `ongkir untuk admin: data kurang (${kurang})` }
  }

  const tarif = deps.tarif ?? dbRateSource
  let hasil: SearchResult
  try {
    hasil = await (deps.cari ?? cariDenganBatas)(pesan.tujuan)
  } catch (e) {
    hasil = { places: [], provider: '', cached: false, level: null, attempts: [], error: (e as Error).message }
  }
  const pilihan = pilihanUnik(hasil.places).slice(0, MAKS_PILIHAN)
  if (!pilihan.length) {
    // Lokasi tidak ketemu atau layanan peta gagal: kalau teksnya persis nama kota di tabel tarif, tetap dihitung tanpa titik.
    const kota = (await tarif.listCities()).find((c) => normCity(c) === normCity(pesan.tujuan))
    if (kota) return hitung(k, pesan, null, kota, deps, `lokasi tidak dicari, "${kota}" ada di tabel tarif${hasil.error ? ` (${hasil.error})` : ''}`)
    const alasan = hasil.error ? 'belum bisa dicari karena layanan peta sedang tidak bisa dihubungi' : 'tidak ketemu'
    return { reply: renderTemplate(tpl.ongkirGagal, { cari: pesan.tujuan, alasan }), sesi: null, reason: `ongkir untuk admin: lokasi ${alasan}${hasil.error ? ` (${hasil.error})` : ''}` }
  }
  if (pilihan.length === 1) return hitung(k, pesan, pilihan[0].p, '', deps, 'satu lokasi ditemukan')
  const daftar = pilihan.map(({ p, pembeda }, i) => `${i + 1}. ${p.name}${pembeda ? `, ${pembeda}` : ''} (${PRECISION_LABEL[p.precision ?? 'kota']})`).join('\n')
  return {
    reply: renderTemplate(tpl.ongkirPilihLokasi, { cari: pesan.tujuan, daftar }),
    sesi: { tahap: 'lokasi', pesan, cari: pesan.tujuan, places: pilihan.map(({ p }) => ringkas(p)) },
    reason: `ongkir untuk admin: ${pilihan.length} pilihan lokasi untuk "${pesan.tujuan}"`,
  }
}

// Cabang asal: "dari karanglo" di pesan, lalu cabang si admin. Nomor admin dua cabang atau owner: Batu.
function asalDari(k: Konteks, pesan: PesanOngkir): string {
  const slugs = k.branches.map((b) => b.slug)
  if (pesan.asal && slugs.includes(pesan.asal)) return pesan.asal
  const milik = cabangAdmin(k.pengirim, k.settings, slugs)
  if (milik.length === 1) return milik[0]
  const bawaan = slugs.includes('batu') ? 'batu' : (milik[0] ?? slugs[0] ?? '')
  return milik.length > 1 && !milik.includes(bawaan) ? milik[0] : bawaan
}

async function hitung(k: Konteks, pesan: PesanOngkir, place: Place | null, kotaTeks: string, deps: OngkirDeps, sebab: string): Promise<HasilOngkir> {
  const tarif = deps.tarif ?? dbRateSource
  const [s, kota] = await Promise.all([deps.ongkir ? Promise.resolve(deps.ongkir) : loadShippingSettings(), tarif.listCities()])
  const match = place ? matchCity(place, kota) : null
  const city = place ? (match?.city ?? place.city) : kotaTeks
  const asal = asalDari(k, pesan)
  const cabang = k.branches.find((b) => b.slug === asal)
  const asalLabel = cabang ? labelCabang(cabang.name) : s.origin || 'toko'
  const titik = s.origins[asal]
  const km = place && titik?.lat != null && titik?.lon != null ? distanceKm({ lat: titik.lat, lon: titik.lon }, place) : null

  const b = pesan.barang!
  const input: QuoteInput = b.jenis === 'ban' ? { tires: { count: b.jumlah, ring: b.ring }, usePacking: false } : b.jenis === 'velg' ? { velg: { count: b.jumlah }, usePacking: false } : { manualWeightKg: b.kg, usePacking: false }
  const quotes = await Promise.all(CARRIERS.map(async (c) => calcQuote(c, city, await tarif.getRate(c, city), input, s)))
  // Berat dihitung terpisah dengan tarif kosong, supaya tetap tersedia walau tarif kota belum diisi.
  const beratQ = calcQuote(CARRIERS[0], city, { carrier: CARRIERS[0], city, perKg: 0, minWeight: 0, etaDays: '', note: '', isSample: false }, input, s)
  const berat =
    beratQ.status === 'OK'
      ? `${kg(beratQ.actualKg)} kg${beratQ.volumeKg > beratQ.actualKg ? `, berat volume ${kg(beratQ.volumeKg)} kg` : ''}, dari ${beratQ.source}`
      : 'ukuran kemasan ring ini belum diisi di pengaturan Ongkir'

  const pembeda = place ? (pilihanUnik([place])[0]?.pembeda ?? '') : ''
  const lokasi = place ? `${place.name}${pembeda ? `, ${pembeda}` : ''}` : city
  // Isian lama (templat tersimpan) tetap diisi, tetapi bawaan kode tidak memakainya.
  const ketepatan = place
    ? `${PRECISION_LABEL[place.precision ?? 'kota']}, ${match?.city ? `cocok dengan kota tarif "${match.city}"` : `belum ada di tabel tarif (dicoba: ${match?.tried.join(', ') || city})`}`
    : 'nama kota di tabel tarif'
  const jarak = km !== null ? `sekitar ${Math.round(km)} km garis lurus dari ${asalLabel} (bukan jarak tempuh)` : place ? 'titik cabang belum diisi di pengaturan Ongkir' : 'tidak dihitung'

  const ok = quotes.filter((q): q is Extract<Quote, { status: 'OK' }> => q.status === 'OK')
  const dasar = { barang: teksBarang(b), asal: asalLabel, lokasi, kota: city, ketepatan, jarak, berat }
  const ringkasHasil = quotes.map((q) => (q.status === 'OK' ? `${q.carrier} ${q.total}` : `${q.carrier} ${q.status}`)).join(', ')
  const reason = `ongkir untuk admin: ${teksBarang(b)} dari ${asal} ke ${city}; ${sebab}; ${ringkasHasil}`

  // Tidak ada ekspedisi yang punya tarif kota ini: satu kalimat. Kalau penyebabnya ukuran kemasan, daftar tetap tampil.
  if (!ok.length && quotes.every((q) => q.status === 'NO_RATE')) return { reply: renderTemplate(k.templates.ongkirTanpaTarif, dasar), sesi: null, reason }

  const samaBerat = ok.every((q) => q.billedKg === ok[0].billedKg)
  const catatan = [
    ok.some((q) => q.isSample) ? `Estimasi. Angka berlabel "${SAMPLE_LABEL}" belum tarif asli.` : ok.length ? 'Estimasi, tarif final mengikuti agen.' : 'Isi ukuran kemasan ring ini di pengaturan Ongkir.',
    // Catatan sumber berat (mis. berat velg perkiraan toko) tetap ikut; rincian berat volume tidak.
    ...(beratQ.status === 'OK' ? beratQ.notes.filter((n) => !/berat volume/i.test(n)) : []),
  ].join('\n')
  const reply = renderTemplate(k.templates.ongkirHasil, {
    ...dasar,
    beratDitagih: ok.length && samaBerat ? `Berat ditagih: ${kg(ok[0].billedKg)} kg` : '',
    daftar: quotes.map((q) => barisEkspedisi(q, !samaBerat)).join('\n'),
    catatan,
  })
  return { reply, sesi: null, reason }
}

// ---------- Sesi per chat admin (tabel BotOngkirSesi) ----------

export async function bacaSesiOngkir(chatId: string, now: Date): Promise<SesiOngkir | null> {
  const row = await db.botOngkirSesi.findUnique({ where: { chatId } })
  if (!row || row.sampai.getTime() <= now.getTime()) return null
  try {
    return JSON.parse(row.data) as SesiOngkir
  } catch {
    return null
  }
}

export async function simpanSesiOngkir(chatId: string, sesi: SesiOngkir | null, now: Date) {
  if (!sesi) {
    await db.botOngkirSesi.deleteMany({ where: { chatId } })
    return
  }
  const data = JSON.stringify(sesi)
  const sampai = new Date(now.getTime() + SESI_ONGKIR_MENIT * 60_000)
  await db.botOngkirSesi.upsert({ where: { chatId }, create: { chatId, data, sampai }, update: { data, sampai } })
}
