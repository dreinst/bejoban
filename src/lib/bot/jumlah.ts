// Pengenal pemicu "kenalkan tipe dulu, stok hanya kalau ditanya". Modul murni.
//
// Alur (keputusan 2 Desember 2026):
//  1. Pelanggan menyebut ukuran: bot mengenalkan pilihan merek dan harga, tanpa stok, lalu menanyakan jumlah.
//  2. Pelanggan bertanya ketersediaan tanpa jumlah ("ada stoknya?"): bot menanyakan butuh berapa ban.
//  3. Pelanggan menyebut jumlah ("4", "butuh dua", "sepasang", "1 set"): bot mengecek stok untuk jumlah itu.
//  4. Pelanggan memilih merek (nama atau nomor urut): percakapan diserahkan ke admin cabang.
// Topik (ukuran, pilihan yang ditawarkan, jumlah) diingat 2 jam sejak balasan bot terakhir.

export const TOPIK_JAM = 2

export type TopikItem = { ukuran: string; label: string; merek: string } // ukuran bentuk baku, label untuk ditampilkan
// jumlah: pilihan sudah dikenalkan, menunggu jumlah | dipilih: satu merek sudah dipilih, menunggu jumlah |
// merek: stok sudah dicek untuk jumlah itu, menunggu pilihan merek
export type TopikTahap = 'jumlah' | 'dipilih' | 'merek'
export type Topik = {
  ukuran: string[] // bentuk baku, mis. 185/65R15
  items: TopikItem[] // pilihan yang sudah ditawarkan, urut seperti di pesan
  jumlah: number | null
  tahap: TopikTahap
}

// Topik masih berlaku kalau waktu kedaluwarsanya belum lewat.
export const topikBerlaku = (sampai: Date | null | undefined, now: Date) => !!sampai && sampai.getTime() > now.getTime()
export const topikSampai = (now: Date, jam = TOPIK_JAM) => new Date(now.getTime() + jam * 3600_000)

// Kolom percakapan <-> topik. Isi kolom yang rusak dianggap tidak ada topik.
export type KolomTopik = { topikUkuran: string; topikMerek: string; topikJumlah: number | null; topikTahap: string; topikSampai: Date | null }
export function bacaTopik(c: KolomTopik | null | undefined, now: Date): Topik | null {
  if (!c || !c.topikUkuran || !topikBerlaku(c.topikSampai, now)) return null
  let items: TopikItem[] = []
  try {
    const raw = JSON.parse(c.topikMerek || '[]')
    if (Array.isArray(raw)) items = raw.filter((x) => x && typeof x.merek === 'string' && typeof x.ukuran === 'string').map((x) => ({ ukuran: x.ukuran, label: String(x.label ?? x.ukuran), merek: x.merek }))
  } catch {
    return null
  }
  return { ukuran: c.topikUkuran.split(',').filter(Boolean), items, jumlah: c.topikJumlah ?? null, tahap: c.topikTahap === 'merek' || c.topikTahap === 'dipilih' ? c.topikTahap : 'jumlah' }
}
export function kolomTopik(t: Topik | null, now: Date): KolomTopik {
  if (!t) return { topikUkuran: '', topikMerek: '', topikJumlah: null, topikTahap: '', topikSampai: null }
  return { topikUkuran: t.ukuran.join(','), topikMerek: JSON.stringify(t.items), topikJumlah: t.jumlah, topikTahap: t.tahap, topikSampai: topikSampai(now) }
}

// ---------- Jumlah ----------

const KATA_BILANGAN: Record<string, number> = {
  satu: 1, sebiji: 1, sebuah: 1, sebatang: 1, siji: 1, setunggal: 1,
  dua: 2, loro: 2, kalih: 2,
  tiga: 3, telu: 3, tigo: 3,
  empat: 4, ampat: 4, empt: 4, papat: 4, sekawan: 4,
  lima: 5, limo: 5, gangsal: 5,
  enam: 6, enem: 6,
  tujuh: 7, pitu: 7,
  delapan: 8, wolu: 8,
  sembilan: 9, songo: 9, sanga: 9,
  sepuluh: 10,
}
const BILANGAN = Object.keys(KATA_BILANGAN).join('|')
// Kata yang menandai angka sebagai jumlah ban, bukan ukuran atau harga.
const SATUAN = '(?:ban|bannya|biji|bj|pcs|pc|buah|bh|unit|roda|ekor|psc)'
const MINTA = '(?:butuh|butuhnya|perlu|perlunya|mau|mo|ambil|beli|pesan|pesen|order|cari|kebutuhan|buat|untuk|utk|tuk|ganti|pasang|ready|ada|ono|stok|stock|sedia|kalau|kalo|klo|cuma|cuman|hanya|jumlah|sejumlah|total|isi)'

// Bagian pesan yang berisi angka tapi bukan jumlah: ukuran, ring, tahun, harga, nomor telepon.
function buangAngkaLain(text: string): string {
  return ` ${text.toLowerCase()} `
    .replace(/\d+(?:[.,]\d+)?\s*x\s*\d+(?:[.,]\d+)?\s*(?:-|r|\s)\s*\d+/g, ' ') // 31x10.5-15
    .replace(/\d{3}\s*(?:\/|\s)\s*\d{2}\s*(?:-|r|zr|\s)?\s*\d{2}(?!\d)/g, ' ') // 185/65 R15
    .replace(/\d{3}\s*(?:-|r)\s*\d{2}(?!\d)/g, ' ') // 165-13
    .replace(/\b(?:ring|r|rim|velg)\s*\d{2}\b/g, ' ') // ring 15, r15
    .replace(/\b(?:rp\.?|harga|hrg)\s*[\d.,]+\s*(?:rb|ribu|k|jt|juta)?/g, ' ') // harga
    .replace(/\d+(?:[.,]\d+)?\s*(?:rb|ribu|k|jt|juta)\b/g, ' ')
    .replace(/\b(?:dot|tahun|thn|th)\s*\d+\b/g, ' ') // tahun produksi
    .replace(/\d{3,}/g, ' ') // angka panjang lain (telepon, tahun, harga)
}

const angka = (s: string): number | null => {
  if (/^\d{1,2}$/.test(s)) return Number(s)
  return KATA_BILANGAN[s] ?? null
}

// Jumlah ban yang diminta, atau null kalau pesan tidak menyebut jumlah.
// bebas = true: angka tunggal tanpa kata lain ("4", "dua aja") juga dihitung jumlah (dipakai saat bot menunggu jumlah).
export function parseJumlah(text: string, bebas = true): number | null {
  const t = buangAngkaLain(text).replace(/[?!.,;:()]+/g, ' ').replace(/\s+/g, ' ')
  const ok = (n: number | null) => (n !== null && n >= 1 && n <= 99 ? n : null)
  // Set dan pasang: "1 set" = 4, "setengah set" = 2, "sepasang" atau "1 pasang" = 2.
  if (/\b(?:setengah|stgh|1\/2)\s*set\b/.test(t)) return 2
  let m = new RegExp(`\\b(\\d{1,2}|${BILANGAN}|se)\\s*(set|stel|pasang|psg)\\b`).exec(t)
  if (m) {
    const n = m[1] === 'se' ? 1 : angka(m[1])
    if (n) return ok(n * (m[2] === 'pasang' || m[2] === 'psg' ? 2 : 4))
  }
  if (/\b(?:sepasang|sepsg|sepasng)\b/.test(t)) return 2
  if (/\b(?:seset|satu set|full set|fullset|sak set)\b/.test(t)) return 4
  if (/\b(?:sebiji|sebuah|sebj)\b/.test(t)) return 1
  // Angka yang diikuti satuan: "4 ban", "dua biji", "4pcs".
  m = new RegExp(`\\b(\\d{1,2}|${BILANGAN})\\s*${SATUAN}\\b`).exec(t)
  if (m) return ok(angka(m[1]))
  // Kata permintaan lalu angka: "butuh 4", "mau ambil dua", "ono 2 ra", "ready 4?".
  m = new RegExp(`\\b${MINTA}\\b(?:\\s+(?:ban|yang|yg|sing|aja|saja|kak|min|mas|mbak|ya|sih|nya|cuma|hanya|sekitar|kira|kira2))*\\s+(\\d{1,2}|${BILANGAN})\\b`).exec(t)
  if (m) return ok(angka(m[1]))
  // "4 aja", "2 saja kak", "papat wae".
  m = new RegExp(`\\b(\\d{1,2}|${BILANGAN})\\s+(?:aja|saja|ae|wae|thok|tok|dulu|sek|ya|kak|min|mas|mbak|gan|bos|om)\\b`).exec(t)
  if (m) return ok(angka(m[1]))
  if (!bebas) return null
  // Pesan hanya berisi satu angka atau kata bilangan, boleh disertai sapaan pendek.
  const sisa = t.replace(/\b(?:kak|kakak|min|mas|mbak|gan|bos|om|pak|bu|ya|yah|dong|deh|aja|saja|ae|wae|nggih|ok|oke|siap|yang|yg|sing)\b/g, ' ').replace(/\s+/g, ' ').trim()
  const n = angka(sisa)
  return n !== null && n <= 12 ? ok(n) : null
}

// ---------- Tanya ketersediaan ----------

// "ada stoknya?", "ready kak?", "ono ra?", "masih ada?", "ada berapa stoknya?". Tanpa ukuran dan jumlah.
// Kata "ada" saja terlalu umum ("ada promo?"), jadi hanya dihitung kalau pesannya memang pertanyaan ada atau tidak.
const RE_KATA_STOK = /\b(?:stok|stock|stoknya|stocknya|setok|stck|ready|redy|redi|tersedia|kosong|habis|barangnya)\b/i
const RE_ADA_SAJA = /^(?:(?:masih|apa|apakah|kalau|kalo|klo|terus|trus|lha|la|nah|nggih|kak|min|mas|mbak)\s+)*(?:ada|adakah|ono|onok|enek|ana|wonten)(?:\s+(?:gak|ga|gk|g|nggak|ngga|enggak|engga|tidak|ndak|nda|ra|mboten|nya|kah|kak|min|mas|mbak|ya|to|tah|po|ta|barange|barangnya|tipe|merek|semua|semuanya|itu|ini))*$/i
export function isTanyaStok(text: string): boolean {
  const t = text.toLowerCase().replace(/[?!.,;:()]+/g, ' ').replace(/\s+/g, ' ').trim()
  return RE_KATA_STOK.test(t) || RE_ADA_SAJA.test(t)
}

// ---------- Pilihan merek ----------

const URUTAN: Record<string, number> = { pertama: 1, kesatu: 1, kedua: 2, ketiga: 3, keempat: 4, kelima: 5, keenam: 6, ketujuh: 7, kedelapan: 8 }

// Nomor urut pilihan. nomorPolos = true: angka tanpa kata lain juga dianggap nomor (daftar yang dikirim bernomor).
export function parseNomorPilihan(text: string, banyak: number, nomorPolos: boolean): number | null {
  const t = text.toLowerCase().replace(/[?!.,;:()]+/g, ' ').replace(/\s+/g, ' ').trim()
  let n: number | null = null
  let m = /\b(?:no|nomor|nomer|nmr|pilihan|opsi|urutan)\s*\.?\s*(\d{1,2})\b/.exec(t)
  if (m) n = Number(m[1])
  if (n === null) {
    m = /\b(?:yang|yg|sing|pilih|ambil)\s+(?:no\s*)?(\d{1,2})\b/.exec(t)
    if (m && !new RegExp(`^\\s*${m[1]}\\s*${SATUAN}`).test(t.slice(m.index + m[0].length - m[1].length))) n = Number(m[1])
  }
  if (n === null) {
    m = /\b(?:yang|yg|sing)?\s*(pertama|kesatu|kedua|ketiga|keempat|kelima|keenam|ketujuh|kedelapan|terakhir|paling murah|termurah)\b/.exec(t)
    if (m) n = m[1] === 'terakhir' ? banyak : m[1] === 'paling murah' || m[1] === 'termurah' ? 1 : URUTAN[m[1]]
  }
  if (n === null && nomorPolos) {
    m = /^(\d{1,2})(?:\s+(?:aja|saja|ae|wae|ya|kak|min|mas|mbak|gan|bos|om))*$/.exec(t)
    if (m) n = Number(m[1])
  }
  return n !== null && n >= 1 && n <= banyak ? n : null
}
