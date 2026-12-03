// Worker bot dengan database: perintah ongkir dari admin (termasuk saat chat diserahkan atau bot diam karena admin
// membalas dari HP), admin vs pelanggan, sesi pilihan lokasi, dan salinan ringkasan untuk owner.
// Pencarian lokasi di-mock lewat opsi `ongkir`. Uji kering: tidak ada yang dikirim. Nomor, tempat, dan tarif karangan.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { siapkanDbUji } from './db-uji'
import type { Place } from '../src/lib/geo/types'
import type { SearchResult } from '../src/lib/geo/search'

let dbUji: Awaited<ReturnType<typeof siapkanDbUji>> | undefined
type Mod = { db: typeof import('../src/lib/db').db; proses: typeof import('../src/lib/bot/process') }
let m: Mod

const ADMIN_BATU = '6281100000001'
const OWNER = '6281100000009'
const T0 = new Date('2026-12-03T03:00:00Z') // 10.00 WIB
const menit = (n: number) => new Date(T0.getTime() + n * 60_000)
const tempat = (name: string, city: string, lat: number, lon: number): Place => ({ name, kecamatan: name, city, province: 'Jawa Timur', lat, lon, display: `${name}, ${city}, Jawa Timur, Indonesia`, precision: 'kecamatan' })
let hasilCari: Place[] = [tempat('Kepanjen', 'Kabupaten Malang', -8.13, 112.57)]
const dicari: string[] = []
const cari = async (q: string): Promise<SearchResult> => {
  dicari.push(q)
  return { places: hasilCari, provider: 'mock', cached: false, level: null, attempts: [] }
}
const BOT = { enabled: true, restrictNumbers: false, startTime: '00:00', endTime: '23:59', gapSec: 0, adminNumbers: { batu: ADMIN_BATU }, ownerNumber: OWNER }

before(async () => {
  dbUji = await siapkanDbUji('botongkir')
  const [{ db }, proses] = await Promise.all([import('../src/lib/db'), import('../src/lib/bot/process')])
  m = { db, proses }
  const batu = await db.branch.create({ data: { slug: 'batu', name: 'Cabang Contoh Batu' } })
  await db.branch.create({ data: { slug: 'karanglo', name: 'Cabang Contoh Karanglo' } })
  await db.stockTire.create({ data: { sizeRaw: '185/65-15', sizeNorm: '185/65R15', ring: 15, brand: 'Alfa Contoh', cabangId: batu.id, stock: 5, price: 520000, kode: '185/65R15|alfa' } })
  await db.shippingRate.create({ data: { carrier: 'JNT_CARGO', city: 'Malang', perKg: 3000, minWeight: 10, etaDays: '2-3', isSample: true } })
  await db.setting.create({ data: { key: 'bot', value: JSON.stringify(BOT) } })
})

after(async () => {
  await m?.db.$disconnect()
  await dbUji?.hapus()
})

let seq = 0
const terkirim: { ke: string; teks: string }[] = []
const kirim = async (chatId: string, body: string, now: Date) => {
  const id = `uji-${++seq}`
  terkirim.length = 0
  await m.proses.processChat(chatId, [{ id, fromMe: false, timestamp: Math.floor(now.getTime() / 1000), body }], {
    send: async (ke, teks) => void terkirim.push({ ke, teks }),
    now,
    live: true,
    maxAgeSec: 600,
    ongkir: { cari },
  })
  const log = await m.db.botLog.findFirst({ where: { input: body }, orderBy: { id: 'desc' } })
  return { log, balas: log?.reply ?? '' }
}
const setBot = (patch: Record<string, unknown>) => m.db.setting.update({ where: { key: 'bot' }, data: { value: JSON.stringify({ ...BOT, ...patch }) } })

test('admin: perintah ongkir dijawab walau chat-nya sedang diserahkan, status tidak berubah', async () => {
  const chat = `${ADMIN_BATU}@c.us`
  const conv = await m.db.botConversation.create({ data: { chatId: chat, customer: ADMIN_BATU, status: 'DISERAHKAN', mutedUntil: menit(300) } })
  const r = await kirim(chat, 'ongkir 4 ban 185/65 R15 ke Kepanjen', menit(0))
  assert.ok(r.balas.startsWith('Estimasi ongkir 4 ban 185/65 R15 dari Cabang Contoh Batu ke Kepanjen'), r.balas)
  assert.ok(r.balas.includes('- J&T Cargo ke Malang: Rp 222.000'))
  assert.match(r.log?.reason ?? '', /^ongkir untuk admin/)
  assert.equal(r.log?.conversationId, null)
  const sesudah = await m.db.botConversation.findUniqueOrThrow({ where: { id: conv.id } })
  assert.equal(sesudah.status, 'DISERAHKAN')
  assert.equal(sesudah.updatedAt.getTime(), conv.updatedAt.getTime(), 'percakapan tidak disentuh')
  // Pesan admin yang bukan ongkir di chat yang sama: tetap diam seperti biasa.
  const lain = await kirim(chat, 'ada ban 185/65 R15?', menit(1))
  assert.equal(lain.balas, '')
  assert.match(lain.log?.reason ?? '', /bot diam: percakapan diserahkan/)
})

test('admin lewat LID dan bot diam karena admin membalas dari HP: ongkir tetap dijawab, pilihan lokasi lewat nomor', async () => {
  const lid = '99900000000077@lid'
  await m.db.waLid.create({ data: { lid, pn: `${ADMIN_BATU}@c.us` } })
  await m.db.waPesan.create({ data: { chatId: lid, waId: 'x1', idPendek: 'X1', dariSaya: true, pengirim: 'admin', isi: 'oke', waktu: menit(-30) } })
  hasilCari = [tempat('Kepanjen', 'Kabupaten Malang', -8.13, 112.57), tempat('Kepanjen', 'Kabupaten Jombang', -7.55, 112.23)]
  dicari.length = 0
  const a = await kirim(lid, 'kirim velg 2 ke kepanjen brp', menit(10))
  assert.match(a.balas, /^Lokasi "kepanjen" ada beberapa\. Balas dengan nomornya:\n1\. Kepanjen, Kabupaten Malang/)
  const sesi = await m.db.botOngkirSesi.findUniqueOrThrow({ where: { chatId: lid } })
  assert.equal(sesi.sampai.toISOString(), menit(40).toISOString(), 'sesi 30 menit')
  const b = await kirim(lid, '1', menit(12))
  assert.ok(b.balas.startsWith('Estimasi ongkir 2 velg dari Cabang Contoh Batu ke Kepanjen, Kabupaten Malang'), b.balas)
  assert.equal(dicari.length, 1, 'satu pencarian untuk dua pesan')
  assert.equal(await m.db.botOngkirSesi.count({ where: { chatId: lid } }), 0, 'sesi selesai')
  // Sesi kedaluwarsa: angka tidak lagi dibaca sebagai pilihan lokasi.
  await kirim(lid, 'kirim velg 2 ke kepanjen brp', menit(20))
  const basi = await kirim(lid, '2', menit(55))
  assert.ok(!basi.balas.startsWith('Estimasi ongkir'))
  hasilCari = [tempat('Kepanjen', 'Kabupaten Malang', -8.13, 112.57)]
})

test('pelanggan biasa yang tanya ongkir tetap memakai alur sekarang', async () => {
  const r = await kirim('6285700000011@c.us', 'Cabang Contoh Batu, ongkir 4 ban 185/65 R15 ke Kepanjen', menit(0))
  assert.ok(!r.balas.startsWith('Estimasi ongkir'), r.balas)
  assert.doesNotMatch(r.log?.reason ?? '', /ongkir untuk admin/)
})

test('saklar ongkir admin mati: pesan admin memakai alur biasa', async () => {
  await setBot({ ongkirAdmin: false })
  const r = await kirim('6281100000002@c.us', 'ongkir 4 ban 185/65 R15 ke Kepanjen', menit(0))
  assert.ok(!r.balas.startsWith('Estimasi ongkir'))
  await setBot({})
})

test('salinan untuk owner: sekali per serah, tidak dobel kalau nomor admin cabang kosong, bisa dimatikan', async () => {
  const pesan = 'Cabang Contoh Batu, ada bridgestone 185/65 R15?'
  await m.db.brand.create({ data: { name: 'Bridgestone' } })
  await kirim('6285700000021@c.us', pesan, menit(0))
  assert.equal(terkirim.length, 3, 'pelanggan, admin cabang, salinan owner')
  assert.equal(terkirim[1].ke, `${ADMIN_BATU}@c.us`)
  assert.ok(terkirim[1].teks.startsWith('Mohon dicek, apakah stok Bridgestone ukuran 185/65 R15 ada?'))
  assert.equal(terkirim[2].ke, `${OWNER}@c.us`)
  assert.equal(terkirim[2].teks, `Salinan untuk owner. Pesan ini juga dikirim ke admin cabang.\n${terkirim[1].teks}`)
  const log = await m.db.botLog.findFirstOrThrow({ where: { reason: 'salinan ringkasan untuk owner' }, orderBy: { id: 'desc' } })
  assert.equal(log.sender, OWNER)

  // Cabang tanpa nomor admin: ringkasan memang ke owner, tanpa salinan.
  await kirim('6285700000022@c.us', 'Cabang Contoh Karanglo, ada bridgestone 185/65 R15?', menit(1))
  assert.deepEqual(terkirim.map((x) => x.ke), ['6285700000022@c.us', `${OWNER}@c.us`])

  await setBot({ salinanOwner: false })
  await kirim('6285700000023@c.us', pesan, menit(2))
  assert.deepEqual(terkirim.map((x) => x.ke), ['6285700000023@c.us', `${ADMIN_BATU}@c.us`])
  await setBot({})
})
