// Mesin jawab chatbot. Modul murni, tanpa model bahasa dan tanpa akses database.
//
// Skema:
//  1. kenali cabang (dari kalimat pembuka tombol situs), ukuran, merek, dan jasa
//  2. cari di data stok dan harga jasa
//  3. ada dan stok lebih dari 0 (atau jasa ada di tabel): jawab harga dan stok asli dari data
//  4. selain itu (tidak ada, stok 0, harga kosong, tidak dikenali): jangan jawab harga,
//     kirim satu kalimat serah ke admin dan siapkan ringkasan untuk admin
//
// Stok per cabang (ctx.stokPerCabang): baris tanpa cabang dijawab seperti biasa. Baris bercabang baru disebut
// setelah cabang pelanggan diketahui (bot menanyakan cabang lebih dulu). Kalau cabang pelanggan kosong tapi
// cabang lain punya stok, bot hanya menyebut nama cabang lain itu (tanpa angka stok dan harga) lalu menyerahkan
// ke admin cabang pelanggan. Saklar mati: semua baris dianggap satu stok seperti sebelumnya.
import { findRing, findSizes, type Size } from '../tire/size'
import { renderTemplate } from '../text/template'
import { namaPendek } from '../tire/cabang'
import { detectBranch, type BotBranch } from './branch'

import type { Status } from './conversation'
import { isTanyaStok, parseJumlah, parseNomorPilihan, type Topik, type TopikItem } from './jumlah'
import { DEFAULT_TEMPLATES, type Templates } from './templates'

export type Tire = {
  id: number
  ring: number
  sizeRaw: string
  sizeNorm: string
  brand: string
  price: number | null // harga asli
  discount: number
  stock: number
  note: string
  cabang?: string | null // slug cabang pemilik baris, null atau kosong untuk baris tanpa cabang
}

export type Service = {
  id: number
  groupName: string
  name: string
  variant: string
  ringMin: number | null
  ringMax: number | null
  minDiameter: number | null
  price: number | null
  unit: string
  altLabel: string
  altPrice: number | null
  note: string
  keywords: string
}

export type BotContext = {
  branches: BotBranch[]
  adminNumbers: Record<string, string> // slug cabang -> nomor admin
  ownerNumber: string
  templates?: Templates
  services?: Service[]
  jamBuka?: string
  customer?: string
  knownBranch?: string // cabang yang diingat untuk nomor pelanggan ini (slug)
  awaiting?: Awaiting | null // bot sedang menunggu jawaban cabang
  stokPerCabang?: boolean // true: stok bercabang hanya disebut untuk cabang pelanggan (bawaan mati di mesin murni)
  byOrderBrands?: string[] // nama merek berstatus by order dari tabel Brand
  forceOwner?: boolean // cabang tidak diketahui: serahkan ke owner tanpa bertanya lagi
  extraNote?: string // tambahan di ringkasan untuk admin
  topik?: Topik | null // topik yang masih berlaku (ukuran, pilihan yang ditawarkan, jumlah), lihat jumlah.ts
  tanyaStokKeAdmin?: boolean // true: barang yang tidak bisa dijawab dari stok ditanyakan ke admin (bawaan mati di mesin murni)
  merekDikenal?: string[] // nama merek aktif di tabel Brand, untuk mengenali merek yang tidak ada di data stok
}

// Tindakan yang menunggu jawaban cabang: serah ke admin, ganti cabang, jawab stok bercabang, atau cek stok sesuai jumlah.
export type AwaitAction = 'serah' | 'ganti' | 'stok' | 'jumlah'
export type Awaiting = { action: AwaitAction; text: string }

export type Outcome = {
  kind: 'stok_ada' | 'jasa_ada' | 'sapaan' | 'tanya_ukuran' | 'serah' | 'tanya_cabang' | 'cabang_diganti' | 'pilihan_tipe' | 'tanya_jumlah' | 'stok_jumlah'
  reply: string // untuk pelanggan, selalu ada
  adminNote: string | null // untuk admin, hanya saat serah
  adminNumber: string // nomor tujuan ringkasan (admin cabang, atau owner)
  status: Status // status percakapan sesudah balasan ini
  branchSlug: string
  branchLabel: string
  sizes: string[]
  sizeLabel: string
  result: string
  reason: string
  branchChosen: string // slug cabang yang disebut atau dipilih pelanggan di pesan ini, untuk diingat
  awaiting: Awaiting | null // simpan di percakapan kalau bot menanyakan cabang
  topik?: Topik | null // topik sesudah balasan ini: undefined = tidak berubah, null = dilupakan
}

const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID')

// Baris "Label:" yang isiannya kosong dibuang dari ringkasan admin, mis. "Merek:" saat merek belum dipilih.
export const buangBarisKosong = (s: string) =>
  s
    .split('\n')
    .filter((l) => !/^[^:\n]{1,30}:\s*$/.test(l))
    .join('\n')

const labelTopik = (t: Topik) => [...new Set(t.items.map((i) => i.label))].join(', ') || t.ukuran.join(', ')
const MAX_LIST = 6
// Pertanyaan merek atau ring tanpa ukuran lengkap: lebih dari ini, bot meminta ukuran lengkap.
export const BATAS_DAFTAR = 8

const tokens = (s: string): string[] => s.toLowerCase().match(/[a-z][a-z0-9+]*/g) ?? []
const NOISE = new Set(['dot', 'cek', 'lama', 'disc', 'ban', 'alus', 'kaasar', 'tahun', 'atau', 'dan'])
const CHAT_WORDS = new Set(['stok', 'harga', 'ada', 'ukuran', 'ring', 'ongkir', 'kirim', 'berapa', 'mau', 'cari', 'tanya', 'sport', 'pro', 'all', 'new', 'bejo', 'batu', 'karanglo', 'halo', 'kak'])

export function brandVocabulary(tires: Tire[]): Set<string> {
  const v = new Set<string>()
  for (const t of tires) for (const w of tokens(t.brand)) if ((w.length >= 3 || w === 'gt') && !NOISE.has(w)) v.add(w)
  return v
}

const noteWithoutDisc = (n: string) => n.replace(/\bdisc(?:ount)?\.?\s*(?:rp\.?\s*)?[\d.,]+/i, '').replace(/\s+/g, ' ').trim()

// Satu baris jawaban stok. Harga setelah potongan disebut bersama harga asalnya.
export function tireLine(t: Tire, withSize = false, withStock = true): string {
  const price = t.price as number
  const head = withSize ? `${t.sizeRaw.trim()} ${t.brand}` : t.brand
  const hargaTxt = t.discount > 0 ? `${rp(price - t.discount)} (harga asal ${rp(price)}, potongan ${rp(t.discount)})` : rp(price)
  const note = noteWithoutDisc(t.note)
  return `- ${head}: ${hargaTxt}${withStock ? `, stok ${t.stock}` : ''}${note ? ` (${note})` : ''}`
}

const usable = (t: Tire) => t.stock > 0 && t.price !== null
const effective = (t: Tire) => (t.price ?? 0) - t.discount
const byPrice = (a: Tire, b: Tire) => effective(a) - effective(b)

function describeMissing(rows: Tire[]): string {
  if (!rows.length) return 'tidak ada baris di data stok'
  const ready = rows.filter((t) => t.stock > 0)
  if (!ready.length) return `stok 0 di semua baris (${rows.length} baris)`
  return `ada stok tapi harga kosong (${ready.length} baris)`
}

// ---------- Jasa ----------

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const hasWord = (text: string, kw: string) => new RegExp(`(?<![a-z0-9])${esc(kw)}(?![a-z0-9])`).test(text)

export function serviceLine(s: Service): string {
  const name = [s.name, s.variant].filter(Boolean).join(' ')
  const main = s.price === 0 ? 'gratis' : `${rp(s.price as number)}${s.unit ? ` ${s.unit}` : ''}`
  const alt = s.altPrice !== null && s.altLabel ? `, ${s.altLabel} ${rp(s.altPrice)}` : ''
  return `- ${name}: ${main}${alt}${s.note ? `, ${s.note}` : ''}`
}

export type ServiceMatch = { groups: string[]; rows: Service[]; failed: string }

export function matchServices(text: string, services: Service[], sizes: Size[], ring: number | null): ServiceMatch {
  const t = text.toLowerCase()
  const scored = services
    .map((s) => ({ s, score: Math.max(0, ...s.keywords.split(',').map((k) => k.trim().toLowerCase()).filter((k) => k && hasWord(t, k)).map((k) => k.length)) }))
    .filter((x) => x.score > 0)
  if (!scored.length) return { groups: [], rows: [], failed: '' }
  const groups = [...new Set(scored.map((x) => x.s.groupName))]
  const knownRing = sizes[0]?.ring ?? ring
  const flot = sizes.find((z) => z.kind === 'flotasi')
  const diameter = flot ? Number(flot.norm.split('x')[0]) : null
  const rows: Service[] = []
  let failed = ''
  for (const g of groups) {
    const inGroup = scored.filter((x) => x.s.groupName === g)
    const top = Math.max(...inGroup.map((x) => x.score))
    let cand = inGroup.filter((x) => x.score === top).map((x) => x.s)
    const big = cand.filter((s) => s.minDiameter !== null && diameter !== null && diameter >= s.minDiameter)
    if (big.length) cand = big
    else {
      cand = cand.filter((s) => s.minDiameter === null || knownRing === null)
      if (knownRing !== null) cand = cand.filter((s) => (s.ringMin === null || knownRing >= s.ringMin) && (s.ringMax === null || knownRing <= s.ringMax))
    }
    if (!cand.length) failed = `jasa ${g}: tidak ada tarif untuk ring ${knownRing}`
    rows.push(...cand)
  }
  if (!failed && rows.some((s) => s.price === null)) failed = 'jasa: harga belum diisi di tabel'
  return { groups, rows, failed }
}

// ---------- Mesin utama ----------

const RE_BOOKING = /\b(?:mau|ingin|pengen|bisa|boleh)\s+(?:datang|dateng|mampir|pasang|booking|pesan|beli)\b|\b(?:booking|reservasi|jadwal|datang|dateng|mampir|ke toko)\b/i
const RE_GANTI = /\b(?:ganti|pindah|ubah)\s+cabang\b/i
// Persetujuan singkat saat daftar hanya berisi satu pilihan: "oke", "ambil", "jadi kak".
const RE_SETUJU = /^(?:ok|oke|okay|okey|okee|sip|siap|ya|iya|iyo|yo|yes|boleh|jadi|ambil|mau|gas|lanjut|deal|setuju|nggih|inggih|pesan|pesen|order)\b[\w\s,.!]{0,30}$/i
const GREETING = new Set('halo hai hi hello kak kakak bejo ban batu karanglo singosari saya aku mau ingin tanya bertanya nanya stok stock dan harga selamat pagi siang sore malam min admin permisi ada yang untuk dong ya mohon info informasi tentang pak bu mas mbak toko tolong cabang di'.split(' '))

const labelCabang = (b: BotBranch) => b.name.replace(/\s*\(.*\)\s*/, '').trim()
const daftarNama = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} dan ${xs[xs.length - 1]}`)

function core(text: string, tires: Tire[], ctx: BotContext, branch: BotBranch | null): Outcome {
  const tpl = ctx.templates ?? DEFAULT_TEMPLATES
  const msg = text.trim()
  const cabang = branch ? labelCabang(branch) : 'Bejo Ban'
  const adminNumber = (branch && ctx.adminNumbers[branch.slug]) || ctx.ownerNumber || ''
  const base = { branchSlug: branch?.slug ?? '', branchLabel: cabang }

  const topik = ctx.topik ?? null
  const serahNow = (reason: string, result: string, sizes: Size[] = [], reply = tpl.serahAdmin, extra: Record<string, string> = {}, catatan = tpl.ringkasanAdmin): Outcome => {
    const sizeLabel = sizes.map((s) => s.label).join(', ') || 'ban yang ditanyakan'
    // Ringkasan admin: ukuran dan jumlah dari pesan ini, atau dari topik yang sedang dibahas.
    const ukuranRingkas = sizes.map((s) => s.label).join(', ') || (topik ? labelTopik(topik) : '')
    const jumlahRingkas = extra.jumlah || (topik?.jumlah ? String(topik.jumlah) : '') || (parseJumlah(msg, false)?.toString() ?? '')
    const shown = adminNumber ? (adminNumber.startsWith('62') ? '0' + adminNumber.slice(2) : adminNumber) : ''
    const vars = {
      cabang,
      ukuran: sizeLabel,
      nomorAdmin: shown,
      kontakAdmin: shown ? `Kalau perlu cepat, kakak bisa hubungi admin di ${shown}.` : '',
      pelanggan: ctx.customer ?? '',
      pertanyaan: msg + (ctx.extraNote ? ` (${ctx.extraNote})` : ''),
      hasil: result,
      ...extra,
    }
    const ringkas = { ...vars, ukuran: ukuranRingkas || extra.ukuranRingkas || '', merek: extra.merek ?? '', jumlah: jumlahRingkas ? `${jumlahRingkas} ban` : '' }
    return {
      kind: 'serah',
      reply: renderTemplate(reply, vars),
      adminNote: buangBarisKosong(renderTemplate(catatan, ringkas)),
      adminNumber,
      status: 'DISERAHKAN',
      topik: null,
      sizes: sizes.length ? sizes.map((s) => s.norm) : (topik?.ukuran ?? []),
      sizeLabel: sizes.map((s) => s.label).join(', '),
      result,
      reason,
      branchChosen: '',
      awaiting: null,
      ...base,
    }
  }
  const ask = (reason: string, result: string, sizes: Size[] = [], action: AwaitAction = 'serah'): Outcome => ({
    kind: 'tanya_cabang',
    reply: renderTemplate(tpl.tanyaCabang, { pilihan: branchChoices(ctx.branches) }),
    adminNote: null,
    adminNumber: ctx.ownerNumber,
    status: 'BARU',
    sizes: sizes.map((z) => z.norm),
    sizeLabel: sizes.map((z) => z.label).join(', '),
    result,
    reason: `${reason}; cabang belum diketahui, bot menanyakan cabang`,
    branchChosen: '',
    awaiting: { action, text: msg },
    ...base,
  })
  // Cabang baru ditanyakan saat dibutuhkan, yaitu sebelum serah terima ke admin.
  const serah = (reason: string, result: string, sizes: Size[] = [], reply?: string, extra?: Record<string, string>, catatan?: string): Outcome =>
    !branch && !ctx.forceOwner ? ask(reason, result, sizes) : serahNow(reason, result, sizes, reply, extra, catatan)
  const say = (kind: Outcome['kind'], reply: string, reason: string, result: string, sizes: Size[] = []): Outcome => ({
    kind,
    reply,
    adminNote: null,
    adminNumber,
    status: 'DIJAWAB_BOT',
    sizes: sizes.map((s) => s.norm),
    sizeLabel: sizes.map((s) => s.label).join(', '),
    result,
    reason,
    branchChosen: '',
    awaiting: null,
    ...base,
  })

  if (!msg) return serah('pesan kosong', 'pesan kosong')

  const sizes = findSizes(msg)
  const ring = sizes.length ? null : findRing(msg)
  const vocab = brandVocabulary(tires)
  const lower = msg.toLowerCase()
  // Merek by order dikenali dari namanya walau tidak ada di data stok, supaya pencarian menyaring merek itu.
  const byOrder = (ctx.byOrderBrands ?? []).filter((n) => n.trim() && hasWord(lower, n.trim().toLowerCase()))
  // Kata dari nama cabang ("Bejo Ban Batu (Hankook Masters)") bukan sebutan merek.
  const kataCabang = new Set(ctx.branches.flatMap((b) => [...tokens(labelCabang(b)), ...(b.aliases ?? []).flatMap(tokens)]))
  // Saklar "tanya stok ke admin": merek resmi (tabel Merek) yang tidak ada di data stok tetap dikenali sebagai merek.
  // Cukup satu kata khas dari namanya ("omega" untuk "Omega Prima"); kata obrolan dan kata nama cabang tidak dihitung.
  const kataMerek = (n: string) => tokens(n).filter((w) => (w.length >= 3 || w === 'gt') && !NOISE.has(w) && !CHAT_WORDS.has(w) && !kataCabang.has(w) && hasWord(lower, w))
  const byOrderDisebut = ctx.tanyaStokKeAdmin ? [...new Set([...byOrder, ...(ctx.byOrderBrands ?? []).filter((n) => kataMerek(n).length)])] : byOrder
  const dikenal = ctx.tanyaStokKeAdmin ? [...new Set([...byOrderDisebut, ...(ctx.merekDikenal ?? []).filter((n) => kataMerek(n).length)])] : byOrder
  const dikenalTerms = ctx.tanyaStokKeAdmin ? [...new Set([...byOrder.flatMap((n) => tokens(n)), ...dikenal.flatMap(kataMerek)])] : byOrder.flatMap((n) => tokens(n))
  const terms = [...new Set([...tokens(msg).filter((w) => vocab.has(w) && !CHAT_WORDS.has(w) && !kataCabang.has(w)), ...dikenalTerms])]
  const jasa = matchServices(msg, ctx.services ?? [], sizes, ring)
  const matchTerms = (t: Tire) => terms.every((w) => tokens(t.brand).includes(w))
  const whyParts: string[] = []
  const resultParts: string[] = []
  const answers: string[] = []

  // Kalau pesan menyebut jasa, ukuran dan ring hanya dipakai untuk memilih tarif jasa, stok tidak dicari.
  const jasaMode = jasa.groups.length > 0

  // Stok per cabang. Saklar mati: cabang baris diabaikan, semua baris satu stok seperti dulu.
  const perCabang = !!ctx.stokPerCabang
  const cabangBaris = (t: Tire) => (perCabang && t.cabang ? t.cabang : null)
  const terlihat = (t: Tire) => {
    const c = cabangBaris(t)
    return c === null || (!!branch && c === branch.slug)
  }
  const cabangLainPunya = (rows: Tire[]) =>
    branch ? [...new Set(rows.filter((t) => usable(t) && cabangBaris(t) !== null && cabangBaris(t) !== branch.slug).map((t) => cabangBaris(t)!))] : []
  const namaCabang = (slug: string) => {
    const b = ctx.branches.find((x) => x.slug === slug)
    return b ? labelCabang(b) : slug
  }
  const tersediaLain: { ukuran: string; cabang: string[] }[] = []

  // ---------- Alur "kenalkan tipe dulu, stok hanya kalau ditanya" (jumlah.ts) ----------
  const namaSingkat = (slug: string) => {
    const b = ctx.branches.find((x) => x.slug === slug)
    return b ? namaPendek(b.name) || labelCabang(b) : slug
  }
  const isByOrder = (brand: string) => (ctx.byOrderBrands ?? []).some((n) => n.trim() && hasWord(brand.toLowerCase(), n.trim().toLowerCase()))
  const sama = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const barisItem = (it: TopikItem) => tires.filter((t) => t.sizeNorm === it.ukuran && sama(t.brand, it.merek))
  const diCabangIni = (t: Tire) => cabangBaris(t) === null || (!!branch && cabangBaris(t) === branch.slug)

  // Satu pilihan (ukuran + merek): harga dari cabang pelanggan kalau diketahui, total stok dari semua cabang.
  const pilihanDari = (it: TopikItem) => {
    const rows = barisItem(it)
    const total = rows.reduce((n, t) => n + Math.max(0, t.stock), 0)
    const berharga = rows.filter((t) => t.price !== null)
    const pool = branch && berharga.some(diCabangIni) ? berharga.filter(diCabangIni) : berharga
    const harga = [...pool].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || byPrice(a, b))[0] ?? null
    const bedaHarga = !branch && new Set(berharga.filter((t) => t.stock > 0).map(effective)).size > 1
    return { it, rows, total, harga, bedaHarga, byOrder: isByOrder(it.merek) }
  }
  type Pilihan = ReturnType<typeof pilihanDari>
  const layak = (p: Pilihan) => !!p.harga && (p.total > 0 || p.byOrder)
  const hargaTeks = (p: Pilihan) => {
    const t = p.harga!
    const price = t.price as number
    const h = t.discount > 0 ? `${rp(price - t.discount)} (harga asal ${rp(price)}, potongan ${rp(t.discount)})` : rp(price)
    const note = noteWithoutDisc(t.note)
    return `${h}${note ? ` (${note})` : ''}${p.bedaHarga ? ', harga bisa beda per cabang' : ''}`
  }
  // Daftar dikelompokkan per ukuran kalau pesannya menyebut lebih dari satu ukuran.
  const daftarPer = (items: TopikItem[], baris: (it: TopikItem, i: number) => string) => {
    const label = [...new Set(items.map((i) => i.label))]
    if (label.length <= 1) return items.map(baris).join('\n')
    return label.map((l) => `${l}:\n${items.map((it, i) => (it.label === l ? baris(it, i) : '')).filter(Boolean).join('\n')}`).join('\n\n')
  }

  // Untuk ringkasan admin: stok tiap cabang apa adanya, mis. "Batu 4, Karanglo 7" (tidak tergantung cabang pelanggan).
  const stokTiapCabang = (p: Pilihan) => {
    const per = new Map<string, number>()
    for (const t of p.rows) {
      const k = cabangBaris(t) ? namaSingkat(cabangBaris(t)!) : perCabang ? 'tanpa cabang' : 'semua cabang'
      per.set(k, (per.get(k) ?? 0) + Math.max(0, t.stock))
    }
    return [...per].map(([k, v]) => `${k} ${v}`).join(', ') || 'tidak ada baris'
  }
  // Status stok satu pilihan untuk n ban. Angka hanya muncul kalau stok kurang dari n.
  const statusStok = (p: Pilihan, n: number) => {
    const bercabang = p.rows.some((t) => cabangBaris(t) !== null)
    const sini = bercabang ? p.rows.filter(diCabangIni).reduce((a, t) => a + Math.max(0, t.stock), 0) : p.total
    const lain = new Map<string, number>()
    if (bercabang && branch) for (const t of p.rows) if (cabangBaris(t) && cabangBaris(t) !== branch.slug && t.stock > 0) lain.set(cabangBaris(t)!, (lain.get(cabangBaris(t)!) ?? 0) + t.stock)
    if (sini >= n) return { teks: 'siap', cukup: true, ringkas: `siap; ${stokTiapCabang(p)}` }
    let perlu = n - sini
    const bantu: string[] = []
    for (const [slug, ada] of [...lain].sort((a, b) => b[1] - a[1])) {
      if (perlu <= 0) break
      const ambil = Math.min(ada, perlu)
      perlu -= ambil
      bantu.push(renderTemplate(tpl.stokCabangLain, { jumlah: sini > 0 || bantu.length ? `${ambil} lagi` : String(ambil), cabangLain: namaSingkat(slug) }))
    }
    const parts = [sini > 0 ? `tinggal ${sini}` : '', ...bantu].filter(Boolean)
    const ringkas = stokTiapCabang(p)
    if (!parts.length) return { teks: p.byOrder ? 'pesan dulu' : 'kosong', cukup: false, ringkas: `${ringkas}${p.byOrder ? ', by order' : ''}` }
    return { teks: parts.join(', ') + (perlu > 0 && p.byOrder ? ', sisanya pesan dulu' : ''), cukup: perlu <= 0, ringkas }
  }
  const butuhCabang = (items: TopikItem[]) => perCabang && !branch && items.some((it) => barisItem(it).some((t) => cabangBaris(t) !== null))
  const sizesDari = (t: Topik) => t.ukuran.flatMap((u) => findSizes(u).slice(0, 1))

  // Cek stok untuk n ban. Satu merek yang sudah dipilih langsung diserahkan ke admin cabang.
  const cekJumlah = (t: Topik, n: number, dipilih: boolean): Outcome => {
    const sz = sizesDari(t)
    const ukuran = labelTopik(t)
    if (butuhCabang(t.items)) {
      if (!ctx.forceOwner) return ask(`cek stok ${ukuran} untuk ${n} ban, stok tercatat per cabang`, `${ukuran}: menunggu cabang untuk cek ${n} ban`, sz, 'jumlah')
      const hasil = t.items.map((it) => `${it.merek} ${it.label}: ${statusStok(pilihanDari(it), n).ringkas}`).join('; ')
      return serahNow(`cek stok ${n} ban, cabang tidak diketahui`, hasil, sz, tpl.serahAdmin, { jumlah: String(n), ...(dipilih ? { merek: t.items.map((i) => i.merek).join(', ') } : {}) })
    }
    const ps = t.items.map(pilihanDari)
    const st = ps.map((p) => statusStok(p, n))
    const hasil = ps.map((p, i) => `${p.it.merek} ${p.it.label}: ${st[i].ringkas}`).join('; ')
    if (dipilih && ps.length === 1) {
      const p = ps[0]
      return serahNow(`pelanggan memilih ${p.it.merek} untuk ${n} ban`, `dipilih ${p.it.merek} ${p.it.label}, ${n} ban; stok ${st[0].ringkas}`, sz, tpl.merekDipilih, {
        merek: p.it.merek,
        ukuran: p.it.label,
        jumlah: String(n),
        stok: st[0].teks,
      })
    }
    const daftar = daftarPer(t.items, (it, i) => `${i + 1}. ${it.merek}: ${ps[i].harga ? hargaTeks(ps[i]) : 'harga dicek admin'}, ${st[i].teks}`)
    return {
      ...say('stok_jumlah', renderTemplate(tpl.stokJumlah, { cabang, ukuran, jumlah: n, daftar }), `cek stok ${n} ban: ${hasil}`, hasil, sz),
      topik: { ...t, jumlah: n, tahap: 'merek' },
    }
  }
  const tanyaJumlah = (t: Topik, why: string): Outcome => ({
    ...say('tanya_jumlah', renderTemplate(tpl.tanyaJumlah, { cabang, ukuran: labelTopik(t) }), why, `${labelTopik(t)}: menunggu jumlah`, sizesDari(t)),
    topik: t,
  })
  // Pelanggan memilih satu atau beberapa pilihan dari daftar yang ditawarkan.
  const pilih = (t: Topik, idx: number[], n: number | null): Outcome => {
    const items = idx.map((i) => t.items[i])
    const satu = items.length === 1
    const baru: Topik = { ...t, items, tahap: satu ? 'dipilih' : 'jumlah' }
    if (n) return cekJumlah(baru, n, satu)
    if (t.jumlah && t.tahap === 'merek') return cekJumlah(baru, t.jumlah, satu)
    return tanyaJumlah(baru, `pelanggan memilih ${items.map((i) => i.merek).join(', ')}, jumlah belum disebut`)
  }

  // Ukuran yang ditanyakan: kenalkan pilihan merek dan harga tanpa stok.
  // longgar = pertanyaan merek atau ring tanpa ukuran lengkap: ukuran tanpa pilihan dilewati, dan kalau pilihannya
  // lebih dari BATAS_DAFTAR bot meminta ukuran lengkap.
  const alurUkuran = (sz: Size[], n: number | null, longgar = false): Outcome | null => {
    const items: TopikItem[] = []
    const dipakai: Size[] = []
    for (const z of sz) {
      const merek = new Map<string, string>()
      for (const t of tires) if (t.sizeNorm === z.norm && (!terms.length || matchTerms(t))) if (!merek.has(t.brand.trim().toLowerCase())) merek.set(t.brand.trim().toLowerCase(), t.brand.trim())
      const ok = [...merek.values()].map((m) => pilihanDari({ ukuran: z.norm, label: z.label, merek: m })).filter(layak)
      if (!ok.length) {
        if (longgar) continue
        return null // satu ukuran tidak punya pilihan: pakai jalur lama (serah ke admin dan sejenisnya)
      }
      ok.sort((a, b) => Number(a.total <= 0) - Number(b.total <= 0) || byPrice(a.harga!, b.harga!))
      items.push(...(longgar ? ok : ok.slice(0, MAX_LIST)).map((p) => p.it))
      dipakai.push(z)
    }
    if (!items.length) return null
    if (longgar && items.length > BATAS_DAFTAR) {
      const what = [ring ? `ring ${ring}` : '', terms.join(' ')].filter(Boolean).join(' ')
      return { ...say('tanya_ukuran', renderTemplate(tpl.tanyaUkuran, { cabang }), `${what}: ${items.length} pilihan, terlalu banyak, minta ukuran lengkap`, `${what}: ${items.length} pilihan`), topik: null }
    }
    sz = dipakai
    // Merek disebut dan hanya satu pilihan: dianggap sudah memilih, jadi jumlah berikutnya langsung diserahkan.
    const t: Topik = { ukuran: sz.map((z) => z.norm), items, jumlah: n, tahap: terms.length && items.length === 1 ? 'dipilih' : 'jumlah' }
    const ukuran = labelTopik(t)
    const ps = items.map(pilihanDari)
    const daftar = daftarPer(items, (it, i) => `- ${it.merek}: ${hargaTeks(ps[i])}${ps[i].total <= 0 ? ' (pesan dulu)' : ''}`)
    const hasil = `${ukuran}: ${items.length} pilihan (${items.map((i) => i.merek).join(', ')})`
    if (RE_BOOKING.test(msg)) {
      // Mau datang atau booking: pilihan (tanpa stok) tetap dikirim, lalu diserahkan ke admin.
      const o = serah(`pelanggan mau datang, pasang, atau booking; ${hasil}`, hasil, sz, undefined, n ? { jumlah: String(n) } : {})
      return { ...o, reply: `${renderTemplate(tpl.stokAda, { cabang, ukuran, daftar })}\n\n${o.reply}` }
    }
    // Jumlah disebut: langsung cek stok (atau langsung diserahkan kalau merek sudah dipilih).
    if (n) return cekJumlah(t, n, t.tahap === 'dipilih')
    return { ...say('pilihan_tipe', renderTemplate(tpl.pilihanTipe, { cabang, ukuran, daftar }), `kenalkan pilihan tanpa stok; ${hasil}`, hasil, sz), topik: t }
  }

  // Barang yang tidak bisa dijawab dari stok (saklar "tanya stok ke admin" di Pengaturan bot):
  // merek by order tanpa baris di Stok ban, ukuran atau merek yang tidak ada di daftar, atau merek yang diminta
  // stoknya 0 di semua cabang. Pelanggan diberi tahu tim akan menjawab, admin cabang ditanya stoknya.
  const kapital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1)
  const kasusTanyaAdmin = (sz: Size[]): { merek: string; alasan: string } | null => {
    if (!ctx.tanyaStokKeAdmin || jasaMode) return null
    const lingkup = (t: Tire) => (sz.length ? sz.some((z) => z.norm === t.sizeNorm) : !ring || t.ring === ring)
    const diminta = tires.filter((t) => lingkup(t) && terms.length > 0 && matchTerms(t))
    const dariData = [...new Set(diminta.map((t) => t.brand.trim()))]
    const sebut = dikenal.length ? daftarNama(dikenal) : dariData.length && dariData.length <= 3 ? daftarNama(dariData) : terms.map(kapital).join(' ')
    const byOrderKosong = byOrderDisebut.filter((nm) => !tires.some((t) => lingkup(t) && kataMerek(nm).every((w) => tokens(t.brand).includes(w))))
    if (byOrderKosong.length) return { merek: daftarNama(byOrderKosong), alasan: 'merek by order, belum ada baris di Stok ban' }
    const kosong = sz.filter((z) => !tires.some((t) => t.sizeNorm === z.norm))
    if (kosong.length) return { merek: terms.length ? sebut : '', alasan: `ukuran ${kosong.map((z) => z.label).join(', ')} tidak ada di daftar stok` }
    if (terms.length && !diminta.length) return { merek: sebut, alasan: 'merek tidak ada di daftar stok' }
    if (terms.length && diminta.every((t) => t.stock <= 0)) return { merek: sebut, alasan: 'stok 0 di semua cabang' }
    return null
  }
  const tanyaAdmin = (k: { merek: string; alasan: string }, sz: Size[]): Outcome => {
    const ukuran = sz.map((z) => z.label).join(', ') || (ring ? `ring ${ring}` : '')
    const barang = [k.merek, ukuran ? `ukuran ${ukuran}` : ''].filter(Boolean).join(' ') || 'barang yang ditanyakan'
    return serah(`tanya stok ke admin: ${k.alasan}`, `${barang}: ${k.alasan}`, sz, tpl.tanyaAdminPelanggan, { merek: k.merek, ukuran, ukuranRingkas: ukuran, barang }, tpl.tanyaAdminStok)
  }

  if (!jasaMode && sizes.length) {
    const o = alurUkuran(sizes.slice(0, 3), parseJumlah(msg, false))
    if (o) return o
  } else if (!jasaMode && topik && topik.items.length && !ring && !RE_BOOKING.test(msg)) {
    // Nama merek dibuang dulu supaya "laufenn 4" terbaca jumlah 4.
    const tanpaMerek = terms.length ? msg.replace(new RegExp(`(?<![a-z0-9])(?:${terms.map(esc).join('|')})(?![a-z0-9])`, 'gi'), ' ') : msg
    const n = parseJumlah(tanpaMerek, true)
    // Merek disebut: pilih dari daftar yang ditawarkan, atau cari merek itu di ukuran yang sama.
    if (terms.length) {
      const idx = topik.items.map((it, i) => (terms.every((w) => tokens(it.merek).includes(w)) ? i : -1)).filter((i) => i >= 0)
      if (idx.length) return pilih(topik, idx, n)
      const o = alurUkuran(sizesDari(topik), n)
      if (o) return o
      const ukuran = labelTopik(topik)
      const k = kasusTanyaAdmin(sizesDari(topik))
      if (k) return tanyaAdmin(k, sizesDari(topik))
      if (byOrder.length) {
        const merek = daftarNama(byOrder)
        return serah(`merek by order ${merek} untuk ${ukuran}`, `${ukuran} (${terms.join(' ')}): tidak ada di data stok; merek by order: ${merek}`, sizesDari(topik), tpl.merekByOrder, { merek, ukuran })
      }
      return serah(`merek ${terms.join(' ')} tidak ada pilihannya di ukuran ${ukuran}`, `${ukuran} (${terms.join(' ')}): tidak ada pilihan yang bisa ditawarkan`, sizesDari(topik))
    }
    // Nomor urut: angka polos hanya dihitung nomor kalau daftar terakhir bernomor (jawaban stok).
    const nomor = parseNomorPilihan(msg, topik.items.length, topik.tahap === 'merek')
    if (nomor) return pilih(topik, [nomor - 1], parseJumlah(msg, false))
    if (topik.tahap === 'merek' && topik.items.length === 1 && RE_SETUJU.test(msg.trim())) return pilih(topik, [0], null)
    if (n) return cekJumlah(topik, n, topik.tahap === 'dipilih')
    if (isTanyaStok(msg)) return topik.jumlah && topik.tahap === 'merek' ? cekJumlah(topik, topik.jumlah, false) : tanyaJumlah(topik, 'pelanggan tanya stok tanpa jumlah')
  }
  // Merek atau ring tanpa ukuran lengkap: sama, kenalkan tipe dan harga dulu tanpa stok.
  if (!jasaMode && !sizes.length && (ring || terms.length)) {
    const sz = [...new Set(tires.filter((t) => (!ring || t.ring === ring) && (!terms.length || matchTerms(t))).map((t) => t.sizeNorm))]
      .map((u) => findSizes(u)[0])
      .filter((z): z is Size => !!z)
      .sort((a, b) => a.ring - b.ring || a.label.localeCompare(b.label))
    const o = alurUkuran(sz, parseJumlah(msg, false), true)
    if (o) return o
  }

  // Baris bercabang hanya disebut setelah cabang pelanggan diketahui: tanyakan cabang lebih dulu.
  if (perCabang && !branch && !ctx.forceOwner && !jasaMode && (sizes.length || terms.length)) {
    const kandidat = sizes.length
      ? tires.filter((t) => sizes.slice(0, 3).some((z) => z.norm === t.sizeNorm) && (!terms.length || matchTerms(t)))
      : tires.filter((t) => (!ring || t.ring === ring) && matchTerms(t))
    if (kandidat.some((t) => cabangBaris(t) !== null)) {
      const what = sizes.length ? sizes.slice(0, 3).map((z) => z.label).join(', ') : [ring ? `ring ${ring}` : '', terms.join(' ')].filter(Boolean).join(' ')
      return ask(`stok ${what} tercatat per cabang`, `${what}: stok per cabang, menunggu cabang`, sizes, 'stok')
    }
  }

  // Stok
  let stockFailed = false
  if (jasaMode) {
    // dilewati
  } else if (sizes.length) {
    const found: string[] = []
    for (const s of sizes.slice(0, 3)) {
      const semua = tires.filter((t) => t.sizeNorm === s.norm && (!terms.length || matchTerms(t)))
      const rows = semua.filter(terlihat)
      const ok = rows.filter(usable).sort(byPrice)
      if (!ok.length) {
        stockFailed = true
        const lain = cabangLainPunya(semua)
        if (lain.length) tersediaLain.push({ ukuran: s.label, cabang: lain })
        // Pelanggan menyebut merek yang tidak ada: laporkan juga kondisi ukuran tanpa filter merek.
        const all = tires.filter((t) => t.sizeNorm === s.norm && terlihat(t))
        const diLain = lain.length ? `; tersedia di cabang ${daftarNama(lain.map(namaCabang))}` : ''
        resultParts.push(`Ukuran ${s.label}${terms.length ? ` (${terms.join(' ')})` : ''}: ${describeMissing(rows)}${terms.length && !rows.length ? `; tanpa filter merek ${describeMissing(all)}` : ''}${diLain}`)
        whyParts.push(`${s.norm}: ${describeMissing(rows)}${diLain}`)
        continue
      }
      resultParts.push(`Ukuran ${s.label}: ${ok.length} baris ready`)
      whyParts.push(`${s.norm}: ${rows.length} baris cocok, ${ok.length} ready`)
      found.push(`${s.label}:\n${ok.slice(0, MAX_LIST).map((t) => tireLine(t)).join('\n')}${ok.length > MAX_LIST ? `\n...dan ${ok.length - MAX_LIST} lainnya.` : ''}`)
    }
    if (!stockFailed) {
      const ukuran = sizes.slice(0, 3).map((s) => s.label).join(', ')
      const daftar = found.length === 1 ? found[0].split('\n').slice(1).join('\n') : found.join('\n\n')
      answers.push(renderTemplate(tpl.stokAda, { cabang, ukuran, daftar }))
    }
  } else if (ring || terms.length) {
    const semua = tires.filter((t) => (!ring || t.ring === ring) && (!terms.length || matchTerms(t)))
    const rows = semua.filter(terlihat)
    const ok = rows.filter(usable).sort(byPrice)
    const what = [ring ? `ring ${ring}` : '', terms.join(' ')].filter(Boolean).join(' ')
    if (!ok.length) {
      stockFailed = true
      const lain = cabangLainPunya(semua)
      if (lain.length) tersediaLain.push({ ukuran: what, cabang: lain })
      const diLain = lain.length ? `; tersedia di cabang ${daftarNama(lain.map(namaCabang))}` : ''
      resultParts.push(`${what}: ${describeMissing(rows)}${diLain}`)
      whyParts.push(`${what}: ${describeMissing(rows)}${diLain}`)
    } else if (ok.length > MAX_LIST) {
      // Terlalu banyak untuk dijawab: minta ukuran, bukan kirim seluruh daftar.
      return say('tanya_ukuran', renderTemplate(tpl.tanyaUkuran, { cabang }), `${what}: ${ok.length} baris ready, minta ukuran`, `${what}: ${ok.length} baris ready`)
    } else if (ok.length) {
      // Angka stok tidak disebut untuk pertanyaan merek atau ring (keputusan 3 Desember 2026).
      answers.push(renderTemplate(tpl.stokAda, { cabang, ukuran: what, daftar: ok.map((t) => tireLine(t, true, false)).join('\n') }))
      resultParts.push(`${what}: ${ok.length} baris ready`)
      whyParts.push(`${what}: ${ok.length} baris ready`)
    }
  }

  // Jasa
  let jasaFailed = false
  if (jasa.groups.length) {
    if (jasa.failed) {
      resultParts.push(jasa.failed)
      whyParts.push(jasa.failed)
      stockFailed = true
      jasaFailed = true
    } else {
      answers.push(renderTemplate(tpl.jasaAda, { cabang, jasa: jasa.groups.join(', ').toLowerCase(), daftar: jasa.rows.map(serviceLine).join('\n') }))
      resultParts.push(`Jasa ${jasa.groups.join(', ')}: ${jasa.rows.length} baris tarif`)
      whyParts.push(`jasa ${jasa.groups.join(', ')}: ${jasa.rows.length} baris`)
    }
  }

  // Pelanggan mau datang, pasang, atau booking: jawaban stok (kalau ada) tetap dikirim, lalu serah terima.
  if (RE_BOOKING.test(msg)) {
    const pre = stockFailed ? '' : answers.join('\n\n')
    const reason = ['pelanggan mau datang, pasang, atau booking', ...whyParts].join('; ')
    const o = serah(reason, resultParts.join('; ') || 'permintaan datang atau booking', sizes)
    return pre ? { ...o, reply: `${pre}\n\n${o.reply}` } : o
  }

  const recognized = sizes.length > 0 || ring !== null || terms.length > 0 || jasa.groups.length > 0
  if (!recognized) {
    // Hanya sapaan atau kalimat pembuka tombol situs: jawab ramah. Ada hal lain yang tidak dikenal: serahkan.
    const unknown = tokens(msg).filter((w) => !GREETING.has(w))
    // Tanya stok atau menyebut jumlah tanpa ukuran ("ada stoknya?", "butuh 4"): minta ukuran dulu.
    if (unknown.length && !topik && (parseJumlah(msg, false) || isTanyaStok(msg))) {
      return say('tanya_ukuran', renderTemplate(tpl.tanyaUkuran, { cabang }), 'tanya stok atau jumlah tanpa ukuran, minta ukuran', '')
    }
    if (!unknown.length) {
      return branch
        ? say('sapaan', renderTemplate(tpl.sapaan, { cabang }), 'hanya sapaan atau kalimat pembuka, cabang dikenali', '')
        : say('tanya_ukuran', renderTemplate(tpl.tanyaUkuran, { cabang }), 'hanya sapaan, minta ukuran', '')
    }
    return serah(`tidak ada ukuran, merek, ring, atau jasa yang dikenali (kata tidak dikenal: ${unknown.slice(0, 5).join(' ')})`, 'pesan tidak dikenali')
  }
  if (!jasaMode && !sizes.length && ring && !terms.length) {
    return say('tanya_ukuran', renderTemplate(tpl.tanyaUkuran, { cabang }), `ring ${ring} saja, minta ukuran lengkap`, `ring ${ring}`)
  }
  if (stockFailed || !answers.length) {
    const why = whyParts.join('; ') || 'tidak ada jawaban dari data'
    const result = resultParts.join('; ') || 'tidak ada hasil'
    // Kosong di cabang pelanggan tapi ada di cabang lain: sebut nama cabangnya saja, tanpa angka stok dan harga.
    if (branch && tersediaLain.length && !jasaFailed) {
      const lain = daftarNama([...new Set(tersediaLain.flatMap((x) => x.cabang))].map(namaCabang))
      const ukuran = tersediaLain.map((x) => x.ukuran).join(', ')
      return serahNow(`${why}; tersedia di cabang lain`, result, sizes, tpl.tersediaCabangLain, { cabangLain: lain, ukuran })
    }
    // Saklar tanya stok ke admin menyala: barang yang tidak bisa dijawab dari stok ditanyakan ke admin cabang.
    const k = jasaFailed ? null : kasusTanyaAdmin(sizes.slice(0, 3))
    if (k) return tanyaAdmin(k, sizes.slice(0, 3))
    // Merek by order yang stoknya kosong: bisa dipesan dulu, serahkan ke admin cabang.
    if (byOrder.length && !jasaMode) {
      const ukuran = sizes.slice(0, 3).map((s) => s.label).join(', ') || (ring ? `ring ${ring}` : 'yang ditanyakan')
      const merek = daftarNama(byOrder)
      return serah(`${why}; merek by order ${merek}`, `${result}; merek by order: ${merek}`, sizes, tpl.merekByOrder, { merek, ukuran })
    }
    return serah(why, result, sizes)
  }
  // Jawaban jasa tidak mengganggu topik ban yang sedang dibahas; jawaban stok jalur lama mengganti topiknya.
  return { ...say(jasaMode ? 'jasa_ada' : 'stok_ada', answers.join('\n\n'), whyParts.join('; '), resultParts.join('; '), sizes), topik: jasaMode ? undefined : null }
}

const branchChoices = (branches: BotBranch[]) => branches.map((b, i) => `${i + 1}. ${labelCabang(b)}`).join('\n')

// Jawaban angka atas pertanyaan cabang: "1" untuk cabang pertama, "2" untuk kedua.
export function parseBranchPick(text: string, branches: BotBranch[]): BotBranch | null {
  const m = /^\s*([1-9])\s*[.!)]?\s*$/.exec(text)
  return m ? (branches[Number(m[1]) - 1] ?? null) : null
}

// Pintu masuk: cabang diambil dari pesan (di mana pun), lalu dari ingatan per nomor pelanggan.
export function handle(text: string, tires: Tire[], ctx: BotContext): Outcome {
  const tpl = ctx.templates ?? DEFAULT_TEMPLATES
  const msg = text.trim()
  const detected = detectBranch(msg, ctx.branches)
  const known = ctx.knownBranch ? (ctx.branches.find((b) => b.slug === ctx.knownBranch) ?? null) : null
  const label = labelCabang
  const plain = (kind: Outcome['kind'], reply: string, reason: string, b: BotBranch | null, awaiting: Outcome['awaiting'] = null): Outcome => ({
    kind,
    reply,
    adminNote: null,
    adminNumber: (b && ctx.adminNumbers[b.slug]) || ctx.ownerNumber || '',
    status: kind === 'tanya_cabang' ? 'BARU' : 'DIJAWAB_BOT',
    branchSlug: b?.slug ?? '',
    branchLabel: b ? label(b) : 'Bejo Ban',
    sizes: [],
    sizeLabel: '',
    result: '',
    reason,
    branchChosen: kind === 'cabang_diganti' && b ? b.slug : '',
    awaiting,
  })
  const confirm = (b: BotBranch) => plain('cabang_diganti', renderTemplate(tpl.cabangDiganti, { cabang: label(b) }), `cabang diganti ke ${b.slug}`, b)

  // Bot sedang menunggu jawaban cabang.
  if (ctx.awaiting) {
    const pick = parseBranchPick(msg, ctx.branches) ?? detected
    if (pick) {
      if (ctx.awaiting.action === 'ganti' || !ctx.awaiting.text) return confirm(pick)
      return { ...core(ctx.awaiting.text, tires, { ...ctx, awaiting: null }, pick), branchChosen: pick.slug }
    }
    // Pelanggan tidak menjawab: serahkan ke owner dengan cabang belum diketahui.
    return core(ctx.awaiting.text || msg, tires, { ...ctx, forceOwner: true, extraNote: `pelanggan tidak menjawab pilihan cabang, pesan terakhir: "${msg.slice(0, 120)}"` }, null)
  }

  if (RE_GANTI.test(msg)) {
    if (detected) return confirm(detected)
    return plain('tanya_cabang', renderTemplate(tpl.tanyaCabang, { pilihan: branchChoices(ctx.branches) }), 'pelanggan minta ganti cabang', known, { action: 'ganti', text: '' })
  }
  const o = core(msg, tires, ctx, detected ?? known)
  return { ...o, branchChosen: detected?.slug ?? '' }
}


