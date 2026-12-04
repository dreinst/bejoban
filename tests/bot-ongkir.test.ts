// Ongkir lewat chat untuk admin: pengenal pesan, alur pilihan lokasi, data kurang, asal cabang, dan salinan owner.
// Pencarian lokasi dan tarif di-mock, tanpa jaringan dan tanpa database. Nomor, tempat, dan tarif karangan.
import test from 'node:test'
import assert from 'node:assert/strict'
import { isOngkir, nomorLokasi, parseOngkir, type BarangOngkir, type SesiOngkir } from '../src/lib/bot/ongkir-admin'
import { jawabOngkirAdmin, type OngkirDeps } from '../src/lib/bot/ongkir-jalan'
import { isNomorAdmin, mergeBot, nomorSalinanOwner } from '../src/lib/bot/policy'
import { DEFAULT_TEMPLATES, TEMPLATE_INFO, TEMPLATE_KE_ADMIN } from '../src/lib/bot/templates'
import { DEFAULT_SETTINGS } from '../src/lib/ongkir/calc'
import type { Rate, RateSource } from '../src/lib/ongkir/types'
import type { SearchResult } from '../src/lib/geo/search'
import type { Place } from '../src/lib/geo/types'
import { renderTemplate } from '../src/lib/text/template'

const branches = [
  { slug: 'batu', name: 'Bejo Ban Batu (Cabang Contoh)', aliases: [] },
  { slug: 'karanglo', name: 'Bejo Ban Karanglo', aliases: ['singosari'] },
]

// ---------- Pengenal pesan ----------

type Harap = { barang: string | null; tujuan: string; asal?: string; tanpaUkuran?: boolean }
const ringkas = (b: BarangOngkir | null) =>
  !b ? null : b.jenis === 'berat' ? `berat ${b.kg}` : b.jenis === 'velg' ? `velg ${b.jumlah}${b.jumlahDisebut ? '' : '?'}` : `ban ${b.jumlah}${b.jumlahDisebut ? '' : '?'} ${b.ukuran} R${b.ring}`

const KALIMAT: [string, Harap][] = [
  ['ongkir 4 ban 185/65 R15 ke Kepanjen', { barang: 'ban 4 185/65 R15 R15', tujuan: 'Kepanjen' }],
  ['kirim velg 2 ke sidoarjo brp', { barang: 'velg 2', tujuan: 'sidoarjo' }],
  ['ongkos kirim 25 kg ke surabaya', { barang: 'berat 25', tujuan: 'surabaya' }],
  ['ongkir ke Jl. Raya Sengkaling No. 5, Dau, Malang', { barang: null, tujuan: 'Jl. Raya Sengkaling No. 5, Dau, Malang' }],
  ['ongkire ban 185/65 r15 papat nang malang piro', { barang: 'ban 4 185/65 R15 R15', tujuan: 'malang' }],
  ['Ongkir 2 ban ring 14 ke blitar ya kak', { barang: 'ban 2 ring 14 R14', tujuan: 'blitar' }],
  ['brp ongkir 205/55r16 1 biji ke Pasuruan?', { barang: 'ban 1 205/55 R16 R16', tujuan: 'Pasuruan' }],
  ['ongkir sidoarjo 2 velg', { barang: 'velg 2', tujuan: 'sidoarjo' }],
  ['ongkir 4 ban 185/65 R15 dari karanglo ke Lawang', { barang: 'ban 4 185/65 R15 R15', tujuan: 'Lawang', asal: 'karanglo' }],
  ['ongkos kirime 10 kilo menyang Kediri', { barang: 'berat 10', tujuan: 'Kediri' }],
  ['cek ongkir jnt ke Probolinggo 2 ban 195/65 R15', { barang: 'ban 2 195/65 R15 R15', tujuan: 'Probolinggo' }],
  ['kirim ban 175/65 R14 sepasang nang Tulungagung', { barang: 'ban 2 175/65 R14 R14', tujuan: 'Tulungagung' }],
  ['ongkir 1 set ban 215/60 R17 ke Mojokerto', { barang: 'ban 4 215/60 R17 R17', tujuan: 'Mojokerto' }],
  ['ongkir ke kepanjen', { barang: null, tujuan: 'kepanjen' }],
  ['ongkir 4 ban ke batu', { barang: null, tujuan: 'batu', tanpaUkuran: true }],
  ['ongkir velg ke Gresik', { barang: 'velg 1?', tujuan: 'Gresik' }],
  ['biaya kirim 3,5 kg ke Malang kota', { barang: 'berat 3.5', tujuan: 'Malang kota' }],
  ['ongkir baraka 2 ban 185/70 R14 tujuan Jember', { barang: 'ban 2 185/70 R14 R14', tujuan: 'Jember' }],
  ['piro ongkire 4 ban r15 nang Banyuwangi mas', { barang: 'ban 4 ring 15 R15', tujuan: 'Banyuwangi' }],
  ['ongkir 185/65 R15 ke Kepanjen', { barang: 'ban 1? 185/65 R15 R15', tujuan: 'Kepanjen' }],
  ['kirim 2 velg ke Batu Malang berapa ya', { barang: 'velg 2', tujuan: 'Batu Malang' }],
  ['ongkir 30kg alamat: Perum Griya Asri Blok C2, Pakis, Malang', { barang: 'berat 30', tujuan: 'Perum Griya Asri Blok C2, Pakis, Malang' }],
  ['ongkir 4 ban 185/65 R15 kepanjen', { barang: 'ban 4 185/65 R15 R15', tujuan: 'kepanjen' }],
  ['ongkir dari batu ke Pandaan 2 ban 185/65 R15', { barang: 'ban 2 185/65 R15 R15', tujuan: 'Pandaan', asal: 'batu' }],
]

for (const [kalimat, h] of KALIMAT) {
  test(`pengenal ongkir: "${kalimat}"`, () => {
    assert.ok(isOngkir(kalimat), 'dikenali sebagai ongkir')
    const p = parseOngkir(kalimat, branches)
    assert.equal(ringkas(p.barang), h.barang)
    assert.equal(p.tujuan, h.tujuan)
    assert.equal(p.asal, h.asal ?? '')
    assert.equal(p.banTanpaUkuran, !!h.tanpaUkuran)
  })
}

test('pesan admin yang bukan ongkir tidak dikenali sebagai ongkir', () => {
  for (const t of ['ada ban 185/65 R15?', 'kirim ke WA saya ya', 'ongkos pasang berapa?', 'nanti saya kirim fotonya', 'halo kak', 'harga velg ring 15?', 'stok laufenn 4 ada?'])
    assert.ok(!isOngkir(t), t)
})

test('nomor pilihan lokasi', () => {
  assert.equal(nomorLokasi('2', 3), 2)
  assert.equal(nomorLokasi('no 3', 3), 3)
  assert.equal(nomorLokasi('nomor 1.', 3), 1)
  assert.equal(nomorLokasi('4', 3), null)
  assert.equal(nomorLokasi('2 ban', 3), null)
})

// ---------- Alur jawaban (pencarian lokasi dan tarif di-mock) ----------

const tempat = (name: string, city: string, lat: number, lon: number, precision: Place['precision'] = 'kecamatan'): Place => ({
  name,
  kecamatan: name,
  city,
  province: 'Jawa Timur',
  lat,
  lon,
  display: `${name}, ${city}, Jawa Timur, Indonesia`,
  precision,
})
const KEPANJEN = tempat('Kepanjen', 'Kabupaten Malang', -8.13, 112.57)
const KEPANJEN_LAIN = tempat('Kepanjen', 'Kabupaten Jombang', -7.55, 112.23, 'alamat')
const hasil = (places: Place[], error?: string): SearchResult => ({ places, provider: 'mock', cached: false, level: null, attempts: [], error })

const TARIF: Rate[] = [{ carrier: 'JNT_CARGO', city: 'Malang', perKg: 3000, minWeight: 10, etaDays: '2-3', note: '', isSample: true }]
const tarif: RateSource = {
  id: 'mock',
  label: 'mock',
  getRate: async (c, city) => TARIF.find((r) => r.carrier === c && r.city.toLowerCase() === city.toLowerCase()) ?? null,
  listCities: async () => ['Malang', 'Surabaya'],
}
const settings = mergeBot({ adminNumbers: { batu: '6281100000001', karanglo: '6281100000002' }, ownerNumber: '6281100000009' })

function admin(pengirim = '6281100000001', cariHasil: SearchResult | Error = hasil([KEPANJEN])) {
  const dicari: string[] = []
  const deps: OngkirDeps = {
    tarif,
    ongkir: DEFAULT_SETTINGS,
    cari: async (q) => {
      dicari.push(q)
      if (cariHasil instanceof Error) throw cariHasil
      return cariHasil
    },
  }
  let sesi: SesiOngkir | null = null
  const kirim = async (text: string, s = settings) => {
    const r = await jawabOngkirAdmin({ text, pengirim, settings: s, branches, templates: DEFAULT_TEMPLATES, sesi }, deps)
    sesi = r ? r.sesi : null
    return r
  }
  return { kirim, dicari, sesi: () => sesi }
}

test('ongkir admin: satu lokasi langsung dihitung sama seperti kalkulator web', async () => {
  const a = admin()
  const r = await a.kirim('ongkir 4 ban 185/65 R15 ke Kepanjen')
  assert.ok(r)
  assert.equal(
    r.reply,
    [
      'Estimasi ongkir 4 ban 185/65 R15',
      'Dari: Bejo Ban Batu',
      'Ke: Kepanjen, Kabupaten Malang, Jawa Timur',
      'Berat ditagih: 74 kg',
      '',
      'J&T Cargo: Rp 222.000 (2-3 hari) (contoh, belum dari agen)',
      'Baraka Express: tarif belum diisi',
      '',
      'Estimasi. Angka berlabel "contoh, belum dari agen" belum tarif asli.',
    ].join('\n'),
  )
  for (const buang of ['Ketepatan', 'Jarak', 'garis lurus', 'pengaturan kemasan', 'berat volume', 'nomor ini admin']) assert.ok(!r.reply.includes(buang), buang)
  assert.equal(r.sesi, null)
  assert.deepEqual(a.dicari, ['Kepanjen'], 'satu pencarian per pesan')
})

function dengan(rates: Rate[]) {
  const sumber: RateSource = { ...tarif, getRate: async (c, city) => rates.find((r) => r.carrier === c && r.city.toLowerCase() === city.toLowerCase()) ?? null }
  return jawabOngkirAdmin({ text: 'ongkir 4 ban 185/65 R15 ke Kepanjen', pengirim: '6281100000001', settings, branches, templates: DEFAULT_TEMPLATES, sesi: null }, { tarif: sumber, ongkir: { ...DEFAULT_SETTINGS, ringPackSample: false }, cari: async () => hasil([KEPANJEN]) })
}
const tarifAsli = (carrier: Rate['carrier'], perKg: number, minWeight = 0, etaDays = ''): Rate => ({ carrier, city: 'Malang', perKg, minWeight, etaDays, note: '', isSample: false })

test('ongkir admin: dua ekspedisi bertarif, berat ditagih satu kali di atas', async () => {
  const r = await dengan([tarifAsli('JNT_CARGO', 3000, 0, '1-2'), tarifAsli('BARAKA', 2500, 0, '2-3')])
  assert.equal(
    r?.reply,
    ['Estimasi ongkir 4 ban 185/65 R15', 'Dari: Bejo Ban Batu', 'Ke: Kepanjen, Kabupaten Malang, Jawa Timur', 'Berat ditagih: 74 kg', '', 'J&T Cargo: Rp 222.000 (1-2 hari)', 'Baraka Express: Rp 185.000 (2-3 hari)', '', 'Estimasi, tarif final mengikuti agen.'].join('\n'),
  )
})

test('ongkir admin: sebagian ekspedisi bertarif, yang kosong ditulis tarif belum diisi', async () => {
  const r = await dengan([tarifAsli('BARAKA', 2500)])
  assert.equal(r?.reply.split('\n').slice(5).join('\n'), 'J&T Cargo: tarif belum diisi\nBaraka Express: Rp 185.000\n\nEstimasi, tarif final mengikuti agen.')
})

test('ongkir admin: berat ditagih beda per ekspedisi ditulis di barisnya', async () => {
  const r = await dengan([tarifAsli('JNT_CARGO', 3000), tarifAsli('BARAKA', 2000, 100)])
  assert.ok(!r?.reply.includes('Berat ditagih'), r?.reply)
  assert.ok(r?.reply.includes('J&T Cargo: Rp 222.000 (74 kg)\nBaraka Express: Rp 200.000 (100 kg)'), r?.reply)
})

test('ongkir admin: tidak ada tarif sama sekali dijawab satu kalimat', async () => {
  const r = await dengan([])
  assert.equal(r?.reply, 'Ongkir 4 ban 185/65 R15 dari Bejo Ban Batu ke Malang belum bisa dihitung karena tarif Malang belum diisi di menu Ongkir, tab Tarif.')
})

test('ongkir admin: beberapa lokasi dikirim bernomor, balasan angka memilih', async () => {
  const a = admin('6281100000001', hasil([KEPANJEN, KEPANJEN_LAIN]))
  const r = await a.kirim('ongkir 2 velg ke kepanjen')
  assert.ok(r)
  assert.ok(r.reply.startsWith('Lokasi "kepanjen" ada beberapa. Balas dengan nomornya:\n1. Kepanjen, Kabupaten Malang, Jawa Timur (sampai kecamatan)\n2. Kepanjen, Kabupaten Jombang, Jawa Timur (sampai alamat)'), r.reply)
  assert.equal(a.sesi()?.tahap, 'lokasi')
  const p = await a.kirim('2')
  assert.ok(p)
  assert.equal(p.reply, 'Ongkir 2 velg dari Bejo Ban Batu ke Kabupaten Jombang belum bisa dihitung karena tarif Kabupaten Jombang belum diisi di menu Ongkir, tab Tarif.')
  assert.equal(a.dicari.length, 1, 'memilih nomor tidak mencari ulang')
  assert.equal(a.sesi(), null)
})

test('ongkir admin: sesi lokasi tidak menelan pesan lain', async () => {
  const a = admin('6281100000001', hasil([KEPANJEN, KEPANJEN_LAIN]))
  await a.kirim('ongkir 2 velg ke kepanjen')
  assert.equal(await a.kirim('ada ban 185/65 R15?'), null, 'bukan nomor: dikembalikan ke alur biasa')
})

test('ongkir admin: tujuan atau barang kurang ditanyakan singkat lalu dilengkapi', async () => {
  const a = admin()
  const t = await a.kirim('ongkir 4 ban 185/65 R15')
  assert.equal(t?.reply, '4 ban 185/65 R15 mau dikirim ke mana? Tulis kota, kecamatan, atau alamatnya. Contoh: ongkir 4 ban 185/65 R15 ke Kepanjen.')
  assert.equal(a.sesi()?.tahap, 'tujuan')
  assert.equal(a.dicari.length, 0, 'belum mencari lokasi')
  const h = await a.kirim('Kepanjen')
  assert.ok(h?.reply.startsWith('Estimasi ongkir 4 ban 185/65 R15\nDari: Bejo Ban Batu\nKe: Kepanjen'), h?.reply)

  const b = admin()
  const k = await b.kirim('ongkir ke kepanjen')
  assert.match(k?.reply ?? '', /^Barangnya apa \(ban dengan ukurannya, velg, atau berat dalam kg\)\? Tujuan: kepanjen\./)
  assert.equal(b.sesi()?.tahap, 'barang')
  const h2 = await b.kirim('25 kg')
  assert.ok(h2?.reply.startsWith('Estimasi ongkir paket 25 kg\nDari: Bejo Ban Batu\nKe: Kepanjen'), h2?.reply)
  assert.match(h2?.reply ?? '', /Berat ditagih: 25 kg/)

  const c = admin()
  const u = await c.kirim('ongkir 4 ban ke batu')
  assert.match(u?.reply ?? '', /^Ukuran bannya berapa\? Tujuan: batu\./)
  const h3 = await c.kirim('185/65 R15')
  assert.ok(h3?.reply.startsWith('Estimasi ongkir 4 ban 185/65 R15\nDari: Bejo Ban Batu\nKe: Kepanjen'), h3?.reply)
})

test('ongkir admin: cabang asal dari pesan, dari nomor admin, atau bawaan Batu yang disebut', async () => {
  const karanglo = await admin('6281100000002').kirim('ongkir 4 ban 185/65 R15 ke Kepanjen')
  assert.ok(karanglo?.reply.includes('Dari: Bejo Ban Karanglo\n'), 'admin Karanglo')
  const dari = await admin('6281100000001').kirim('ongkir 4 ban 185/65 R15 dari karanglo ke Kepanjen')
  assert.ok(dari?.reply.includes('Dari: Bejo Ban Karanglo\n'), '"dari karanglo" mengalahkan cabang admin')
  const dua = mergeBot({ adminNumbers: { batu: '6281100000005', karanglo: '6281100000005' }, ownerNumber: '6281100000009' })
  const r = await admin('6281100000005').kirim('ongkir 4 ban 185/65 R15 ke Kepanjen', dua)
  assert.ok(r?.reply.includes('Dari: Bejo Ban Batu\n') && !r.reply.includes('nomor ini admin'), r?.reply)
  const owner = await admin('6281100000009').kirim('ongkir 4 ban 185/65 R15 ke Kepanjen')
  assert.ok(owner?.reply.includes('Dari: Bejo Ban Batu\n'), owner?.reply)
})

test('ongkir admin: layanan peta gagal dijawab sopan, kota yang ada di tabel tarif tetap dihitung', async () => {
  const gagal = await admin('6281100000001', new Error('batas waktu pencarian lokasi habis')).kirim('ongkir 4 ban 185/65 R15 ke Kepanjen')
  assert.equal(gagal?.reply, 'Maaf, lokasi "Kepanjen" belum bisa dicari karena layanan peta sedang tidak bisa dihubungi. Coba tulis nama kecamatan atau kotanya saja, atau hitung di menu Ongkir.')
  const kosong = await admin('6281100000001', hasil([])).kirim('ongkir 2 velg ke Antah Berantah')
  assert.equal(kosong?.reply, 'Maaf, lokasi "Antah Berantah" tidak ketemu. Coba tulis nama kecamatan atau kotanya saja, atau hitung di menu Ongkir.')
  const kota = await admin('6281100000001', hasil([], 'Penyedia lokasi tidak bisa dihubungi')).kirim('ongkir 2 velg ke malang')
  assert.ok(kota?.reply.startsWith('Estimasi ongkir 2 velg\nDari: Bejo Ban Batu\nKe: Malang\n'), kota?.reply)
})

test('ongkir admin: pesan yang bukan ongkir dikembalikan ke alur biasa', async () => {
  assert.equal(await admin().kirim('ada ban 185/65 R15?'), null)
})

// ---------- Nomor admin, salinan owner, dan nomor yang tidak dikirim ke pelanggan ----------

test('nomor admin cabang dan owner dikenali, pelanggan tidak', () => {
  assert.ok(isNomorAdmin('6281100000001@c.us', settings))
  assert.ok(isNomorAdmin('081100000002', settings))
  assert.ok(isNomorAdmin('+62 811-0000-0009', settings))
  assert.ok(!isNomorAdmin('6285700000001', settings))
  assert.ok(!isNomorAdmin('', mergeBot({})))
})

test('salinan owner: hanya kalau saklar menyala dan nomor owner berbeda dari tujuan', () => {
  assert.equal(nomorSalinanOwner('6281100000001', settings), '6281100000009')
  assert.equal(nomorSalinanOwner('081100000009', settings), null, 'nomor admin kosong sehingga pesan sudah ke owner')
  assert.equal(nomorSalinanOwner('6281100000001', { ...settings, salinanOwner: false }), null)
  assert.equal(nomorSalinanOwner('6281100000001', { ...settings, ownerNumber: '' }), null)
  assert.equal(mergeBot({}).salinanOwner, true, 'bawaan menyala')
  assert.equal(mergeBot({}).ongkirAdmin, true, 'bawaan menyala')
})

test('templat pelanggan tidak memuat nomor admin; templat lama dengan {kontakAdmin} terisi kosong', () => {
  for (const [k, v] of Object.entries(DEFAULT_TEMPLATES)) assert.ok(!/\{(kontakAdmin|nomorAdmin)\}/.test(v), k)
  for (const [k, info] of Object.entries(TEMPLATE_INFO)) assert.ok(!info.vars.includes('kontakAdmin') && !info.vars.includes('nomorAdmin'), k)
  for (const k of ['ongkirHasil', 'ongkirTanpaTarif', 'ongkirPilihLokasi', 'ongkirKurang', 'ongkirGagal'] as const) assert.ok(TEMPLATE_KE_ADMIN.includes(k), k)
  assert.equal(renderTemplate('Admin membalas di sini. {kontakAdmin}', { kontakAdmin: '' }), 'Admin membalas di sini.')
})
