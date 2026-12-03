// Pengenal pesan ongkir dari admin lewat chat ("ongkir 4 ban 185/65 R15 ke Kepanjen"). Modul murni, tanpa database.
// Penghitungan dan pencarian lokasi ada di ongkir-jalan.ts.
import { findRing, findSizes } from '../tire/size'
import { parseJumlah } from './jumlah'
import { detectBranch, type BotBranch } from './branch'
import type { Place } from '../geo/types'

export type BarangOngkir =
  | { jenis: 'ban'; jumlah: number; ring: number; ukuran: string; jumlahDisebut: boolean }
  | { jenis: 'velg'; jumlah: number; jumlahDisebut: boolean }
  | { jenis: 'berat'; kg: number }

export type PesanOngkir = {
  barang: BarangOngkir | null
  banTanpaUkuran: boolean // "ongkir ban ke ..." tanpa ukuran atau ring
  tujuan: string // teks tujuan apa adanya (kota, kecamatan, atau alamat tempel)
  asal: string // slug cabang dari "dari karanglo", kosong kalau tidak disebut
  jumlah?: number | null // jumlah yang sudah disebut walau barangnya belum lengkap ("4 ban" tanpa ukuran)
}

// Sesi ongkir per chat admin: menunggu nomor lokasi, tujuan, atau barang.
export type SesiOngkir = { tahap: 'lokasi' | 'tujuan' | 'barang'; pesan: PesanOngkir; cari?: string; places?: Place[] }
export const SESI_ONGKIR_MENIT = 30

const RE_ONGKIR = /(?<![a-z])(?:ongkir\w*|ongkos\s*(?:e\s*)?(?:kirim|ngirim)\w*|ongkose\s*(?:kirim|ngirim)\w*|biaya\s*(?:kirim|pengiriman)\w*|ekspedisi|kargo|cargo|j\s*&\s*t|jnt|baraka)(?![a-z])/i
const RE_KIRIM = /(?<![a-z])(?:kirim\w*|ngirim\w*|dikirim\w*|kirimin|paketin|dipaketkan)(?![a-z])/i
const RE_KE = /(?<![a-z])(?:ke|nang|neng|menyang|nyang|tekan|tujuan|tujuane|alamat|alamate)(?![a-z])\s*:?\s*/i

// Pesan soal ongkir: kata ongkir (dan sejenisnya), atau kata kirim yang disertai tujuan dan barang
// ("kirim velg 2 ke sidoarjo"), supaya "kirim ke WA saya ya" tidak dianggap ongkir.
const RE_ADA_BARANG = /(?<![a-z])(?:ban|velg|velk|velq|vleg|pelek|paket|ring|r\s*\d{2})(?![a-z])|\d+\s*(?:kg|kilo)|\d{2,3}\s*[/x]\s*\d{2}/i
export const isOngkir = (text: string) => RE_ONGKIR.test(text) || (RE_KIRIM.test(text) && RE_KE.test(text) && RE_ADA_BARANG.test(text))

const RE_KG = /(\d+(?:[.,]\d+)?)\s*(?:kg|kilo(?:gram)?)(?![a-z])/i
const RE_VELG = /(?<![a-z])(?:velg|velk|velq|vleg|pelek|pelk)(?![a-z])/i
const RE_BAN = /(?<![a-z])ban(?![a-z])/i
// Pola ukuran dan jumlah yang dibuang dari teks tujuan.
const RE_UKURAN = /\d{2,3}\s*[/x]\s*\d{2}(?:\s*[-\s]?\s*(?:zr|r|-)?\s*\d{2})?|\d{1,2}[.,]\d{2}\s*-\s*\d{2}|(?<![a-z])(?:ring|r)\s*\d{2}(?!\d)/gi
const SATUAN = '(?:ban|velg|velk|velq|vleg|pelek|biji|buah|bh|pcs|unit)'
const RE_N_SATUAN = new RegExp(`(?<![\\d/])(\\d{1,3})\\s*${SATUAN}(?![a-z])`, 'i')
const RE_SATUAN_N = new RegExp(`(?<![a-z])${SATUAN}\\s*(\\d{1,3})(?![\\d/.,x])`, 'i')
const RE_BARANG_BUANG = new RegExp(`(?<![\\d/])\\d{1,3}\\s*${SATUAN}(?![a-z])|(?<![a-z])${SATUAN}\\s*\\d{1,3}(?![\\d/.,x])|\\d+(?:[.,]\\d+)?\\s*(?:kg|kilo(?:gram)?)(?![a-z])|(?<![a-z])${SATUAN}(?![a-z])`, 'gi')
// Kata pengisi di ujung atau di awal teks tujuan.
const PENGISI = new Set(
  'brp berapa piro pira pinten ya yo yaa kak mas mbak mba pak bu bos dong sih nggih ngge tah ta kah nya e ongkir ongkire ongkirnya ongkos kirim ngirim dikirim kirimin paket via lewat pakai pake jnt j&t cargo kargo baraka ekspedisi kira kira-kira kira2 kisaran estimasi cek tolong mohon minta sama dan untuk buat gawe totale total semua'
    .split(' '),
)

const rapikanTujuan = (s: string) => {
  const kata = s.replace(/[?!]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
  const bersih = (w: string) => w.toLowerCase().replace(/[.,:;]+$/, '')
  while (kata.length && (PENGISI.has(bersih(kata[kata.length - 1])) || !bersih(kata[kata.length - 1]))) kata.pop()
  while (kata.length && (PENGISI.has(bersih(kata[0])) || !bersih(kata[0]))) kata.shift()
  return kata.join(' ').replace(/^[,.:;\s]+|[,.:;\s]+$/g, '').trim()
}

// Barang dari satu potong teks. `bebas` = angka tanpa satuan boleh dibaca sebagai jumlah (bagian sebelum tujuan).
export function parseBarang(seg: string, bebas: boolean): { barang: BarangOngkir | null; banTanpaUkuran: boolean; jumlah?: number | null } {
  const kg = RE_KG.exec(seg)
  if (kg) return { barang: { jenis: 'berat', kg: Number(kg[1].replace(',', '.')) }, banTanpaUkuran: false }
  const satuan = RE_N_SATUAN.exec(seg) ?? RE_SATUAN_N.exec(seg)
  const tanpaUkuran = seg.replace(RE_UKURAN, ' ')
  // Bagian sebelum tujuan pendek dan tanpa alamat, jadi satu kata bilangan di mana pun dihitung jumlah ("ban 185/65 r15 papat").
  const perKata = () => tanpaUkuran.split(/[\s,]+/).map((w) => parseJumlah(w, true)).find((n) => n !== null) ?? null
  const angka = satuan ? Number(satuan[1]) : (parseJumlah(tanpaUkuran, false) ?? (bebas ? perKata() : null))
  const jumlah = angka && angka > 0 && angka <= 200 ? angka : null
  if (RE_VELG.test(seg)) return { barang: { jenis: 'velg', jumlah: jumlah ?? 1, jumlahDisebut: !!jumlah }, banTanpaUkuran: false }
  const size = findSizes(seg)[0]
  const ring = size?.ring ?? findRing(seg)
  if (ring) return { barang: { jenis: 'ban', jumlah: jumlah ?? 1, ring, ukuran: size?.label ?? `ring ${ring}`, jumlahDisebut: !!jumlah }, banTanpaUkuran: false }
  return { barang: null, banTanpaUkuran: RE_BAN.test(seg), jumlah }
}

// Uraikan pesan ongkir: barang, tujuan, dan cabang asal ("dari karanglo").
export function parseOngkir(text: string, branches: BotBranch[]): PesanOngkir {
  let t = text.replace(/\s+/g, ' ').trim()
  let asal = ''
  const dari = /(?<![a-z])(?:dari|seko|teko|soko)\s+(?:cabang\s+)?((?:bejo\s*ban\s+)?[a-z]+)/i.exec(t)
  if (dari) {
    const b = detectBranch(dari[1], branches)
    if (b) {
      asal = b.slug
      t = (t.slice(0, dari.index) + ' ' + t.slice(dari.index + dari[0].length)).replace(/\s+/g, ' ').trim()
    }
  }
  const ke = RE_KE.exec(t)
  const kepala = ke ? t.slice(0, ke.index) : t
  let ekor = ke ? t.slice(ke.index + ke[0].length) : ''
  // Barang dicari di bagian sebelum tujuan dulu; di bagian tujuan hanya yang bersatuan jelas (alamat bisa memuat angka).
  let b = parseBarang(kepala, true)
  if (!b.barang && ekor) {
    const dariEkor = parseBarang(ekor, false)
    if (dariEkor.barang || dariEkor.banTanpaUkuran) b = { barang: dariEkor.barang, banTanpaUkuran: b.banTanpaUkuran || dariEkor.banTanpaUkuran, jumlah: b.jumlah ?? dariEkor.jumlah }
  }
  let tujuan = ''
  if (ke) {
    ekor = ekor.replace(RE_UKURAN, ' ').replace(RE_BARANG_BUANG, ' ')
    tujuan = rapikanTujuan(ekor)
  } else {
    // Tanpa kata "ke": sisa teks sesudah kata ongkir, barang, dan pengisi dianggap tujuan ("ongkir sidoarjo 2 velg").
    const sisa = rapikanTujuan(kepala.replace(RE_ONGKIR, ' ').replace(RE_KIRIM, ' ').replace(RE_UKURAN, ' ').replace(RE_BARANG_BUANG, ' ').replace(/(?<![a-z\d])\d{1,3}(?![a-z\d])/gi, ' '))
    tujuan = /[a-z]{3}/i.test(sisa) ? sisa : ''
  }
  return { barang: b.barang, banTanpaUkuran: !b.barang && b.banTanpaUkuran, tujuan: tujuan.slice(0, 160), asal, jumlah: b.barang ? null : (b.jumlah ?? null) }
}

// Gabung pesan lanjutan ke sesi: bagian yang disebut di pesan baru menggantikan yang lama.
export const gabungPesan = (lama: PesanOngkir, baru: PesanOngkir): PesanOngkir => ({
  // Jumlah dari pesan sebelumnya ("ongkir 4 ban ke batu", lalu "185/65 R15") dipakai kalau pesan baru tidak menyebutnya.
  barang: baru.barang && baru.barang.jenis !== 'berat' && !baru.barang.jumlahDisebut && lama.jumlah ? { ...baru.barang, jumlah: lama.jumlah, jumlahDisebut: true } : (baru.barang ?? lama.barang),
  jumlah: baru.barang ? null : (baru.jumlah ?? lama.jumlah ?? null),
  banTanpaUkuran: baru.barang ? false : baru.banTanpaUkuran || (!lama.barang && lama.banTanpaUkuran),
  tujuan: baru.tujuan || lama.tujuan,
  asal: baru.asal || lama.asal,
})

// Pertanyaan singkat untuk bagian yang belum ada, atau kosong kalau sudah lengkap.
export function kurangnya(p: PesanOngkir): string {
  const barang = !p.barang
  const tujuan = !p.tujuan
  if (barang && tujuan) return p.banTanpaUkuran ? 'Ukuran bannya berapa, dan dikirim ke mana?' : 'Barangnya apa (ban dengan ukurannya, velg, atau berat dalam kg) dan dikirim ke mana?'
  if (barang) return p.banTanpaUkuran ? `Ukuran bannya berapa? Tujuan: ${p.tujuan}.` : `Barangnya apa (ban dengan ukurannya, velg, atau berat dalam kg)? Tujuan: ${p.tujuan}.`
  if (tujuan) return `${teksBarang(p.barang!)} mau dikirim ke mana? Tulis kota, kecamatan, atau alamatnya.`
  return ''
}

export function teksBarang(b: BarangOngkir): string {
  if (b.jenis === 'berat') return `paket ${String(b.kg).replace('.', ',')} kg`
  const jml = b.jumlahDisebut ? '' : ' (jumlah tidak disebut, dihitung 1)'
  return b.jenis === 'velg' ? `${b.jumlah} velg${jml}` : `${b.jumlah} ban ${b.ukuran}${jml}`
}

// Balasan berupa nomor pilihan lokasi ("2", "no 2", "nomor 2", "yang 2").
export function nomorLokasi(text: string, banyak: number): number | null {
  const m = /^\s*(?:no\.?|nomor|nmr|yang|sing|pilih)?\s*(\d{1,2})\s*[.)]?\s*$/i.exec(text)
  if (!m) return null
  const n = Number(m[1])
  return n >= 1 && n <= banyak ? n : null
}

// Teks tujuan lanjutan yang wajar dianggap lokasi (bukan pertanyaan stok dari admin yang sedang menguji sebagai pelanggan).
export const tampakLokasi = (text: string) => {
  const t = text.trim()
  return t.length >= 3 && t.length <= 200 && /[a-z]{3}/i.test(t) && !findSizes(t).length && !/\?$/.test(t) && !/(?<![a-z])(?:ada|stok|ready|harga|berapa)(?![a-z])/i.test(t)
}
