// Worker bot dengan database: topik tersimpan dan kedaluwarsa 2 jam, serta bot diam di chat yang dibalas admin
// dari HP (dibaca dari cermin chat, termasuk chat yang tersimpan dengan id LID). Uji kering: tidak ada yang dikirim.
// Basis data PostgreSQL sementara sendiri (tests/db-uji.ts). Semua nomor, merek, harga, dan isi pesan karangan.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { siapkanDbUji } from './db-uji'

let dbUji: Awaited<ReturnType<typeof siapkanDbUji>> | undefined

type Mod = {
  db: typeof import('../src/lib/db').db
  proses: typeof import('../src/lib/bot/process')
}
let m: Mod

const CHAT = '6285700000001@c.us'
const CHAT_LID = '99900000000001@lid'
const CHAT2 = '6285700000002@c.us'
const CHAT3 = '6285700000003@c.us'
const T0 = new Date('2026-12-02T03:00:00Z') // 10.00 WIB

before(async () => {
  dbUji = await siapkanDbUji('botjumlah')
  const [{ db }, proses] = await Promise.all([import('../src/lib/db'), import('../src/lib/bot/process')])
  m = { db, proses }
  const batu = await db.branch.create({ data: { slug: 'batu', name: 'Cabang Contoh Batu' } })
  const karanglo = await db.branch.create({ data: { slug: 'karanglo', name: 'Cabang Contoh Karanglo' } })
  const baris = (brand: string, cabangId: number, stock: number, price: number) => ({ sizeRaw: '185/65-15', sizeNorm: '185/65R15', ring: 15, brand, cabangId, stock, price, kode: `185/65R15|${brand.toLowerCase()}` })
  await db.stockTire.createMany({
    data: [baris('Alfa Contoh', batu.id, 5, 520000), baris('Alfa Contoh', karanglo.id, 1, 520000), baris('Beta Elite', batu.id, 1, 615000), baris('Beta Elite', karanglo.id, 3, 615000)],
  })
  await db.setting.create({
    data: { key: 'bot', value: JSON.stringify({ enabled: true, restrictNumbers: false, startTime: '00:00', endTime: '23:59', gapSec: 0, adminNumbers: { batu: '6281100000001' } }) },
  })
})

after(async () => {
  await m?.db.$disconnect()
  await dbUji?.hapus()
})

let seq = 0
const kirim = async (chatId: string, body: string, now: Date) => {
  const msg = { id: `uji-${++seq}`, fromMe: false, timestamp: Math.floor(now.getTime() / 1000), body }
  await m.proses.processChat(chatId, [msg], { send: async () => void 0, now, live: false, maxAgeSec: 600 })
  const log = await m.db.botLog.findFirst({ where: { input: body, sender: chatId.replace(/@.*/, '') }, orderBy: { id: 'desc' } })
  return { log, balas: log?.reply ?? '' }
}
const menit = (n: number) => new Date(T0.getTime() + n * 60_000)

test('topik tersimpan di percakapan: ukuran, lalu jumlah, lalu pilih merek', async () => {
  const a = await kirim(CHAT, 'Halo kak Cabang Contoh Batu, ada ban 185/65 R15?', menit(0))
  assert.match(a.balas, /Ini pilihan untuk ukuran 185\/65 R15/)
  assert.ok(!/siap|tinggal/.test(a.balas))
  let conv = await m.db.botConversation.findFirstOrThrow({ where: { chatId: CHAT } })
  assert.equal(conv.topikUkuran, '185/65R15')
  assert.equal(conv.topikTahap, 'jumlah')
  assert.equal(conv.topikSampai?.toISOString(), menit(120).toISOString())

  const b = await kirim(CHAT, '4 kak', menit(5))
  assert.match(b.balas, /Alfa Contoh: Rp 520\.000, siap/)
  assert.match(b.balas, /Beta Elite: Rp 615\.000, tinggal 1, 3 lagi bisa diambilkan dari Cabang Contoh Karanglo/)
  conv = await m.db.botConversation.findFirstOrThrow({ where: { chatId: CHAT } })
  assert.equal(conv.topikJumlah, 4)
  assert.equal(conv.topikTahap, 'merek')

  const c = await kirim(CHAT, 'alfa aja', menit(7))
  assert.ok(c.log?.handoff)
  conv = await m.db.botConversation.findFirstOrThrow({ where: { chatId: CHAT } })
  assert.equal(conv.status, 'DISERAHKAN')
  assert.equal(conv.topikUkuran, '', 'topik dilupakan sesudah serah')
  const ringkasan = await m.db.botLog.findFirstOrThrow({ where: { reason: 'ringkasan untuk admin' }, orderBy: { id: 'desc' } })
  for (const baris of ['Ukuran: 185/65 R15', 'Merek: Alfa Contoh', 'Jumlah: 4 ban']) assert.ok(ringkasan.reply.includes(baris), baris)
})

test('lewat 2 jam: pesan berikutnya dianggap pertanyaan baru', async () => {
  await kirim(CHAT2, 'Cabang Contoh Batu, 185/65 R15 ready?', menit(0))
  const lama = await kirim(CHAT2, '4', menit(121))
  assert.ok(!/siap|tinggal/.test(lama.balas), 'jumlah tanpa topik tidak dicek stoknya')
  const masih = await kirim(CHAT2, '185/65 R15', menit(130))
  assert.match(masih.balas, /Ini pilihan untuk ukuran/)
  const masihIngat = await kirim(CHAT2, 'butuh 2', menit(240))
  assert.match(masihIngat.balas, /siap/, 'topik diperbarui pukul +130 menit, jadi masih diingat pukul +240')
  const cek = await kirim(CHAT2, 'kalau 3?', menit(361))
  assert.ok(!/siap|tinggal/.test(cek.balas), 'topik terakhir diperbarui pukul +240 menit, jadi +361 menit sudah lewat 2 jam')
})

test('bot diam kalau admin membalas dari HP dalam 12 jam terakhir, termasuk chat yang tersimpan dengan id LID', async () => {
  // Admin membalas 3 jam lalu; cermin chat menyimpannya dengan id LID, pemetaannya ada di wa_lid.
  await m.db.waLid.create({ data: { lid: CHAT_LID, pn: CHAT3 } })
  await m.db.waPesan.create({ data: { chatId: CHAT_LID, waId: 'a1', idPendek: 'A1', dariSaya: true, pengirim: 'admin', isi: 'nanti saya cek ya', waktu: menit(-180) } })
  const diam = await kirim(CHAT3, 'ada 185/65 R15?', menit(0))
  assert.equal(diam.balas, '')
  assert.match(diam.log?.reason ?? '', /admin membalas dari HP dalam 12 jam/)

  // Kiriman bot yang sempat tertulis admin tidak dihitung.
  await m.db.waPesan.deleteMany({ where: { chatId: CHAT_LID } })
  await m.db.waPesan.create({ data: { chatId: CHAT3, waId: 'b1', idPendek: 'B1', dariSaya: true, pengirim: 'admin', isi: 'balasan bot', waktu: menit(-10) } })
  await m.db.waKirimBot.create({ data: { idPendek: 'B1' } })
  const jawab = await kirim(CHAT3, 'ada 185/65 R15 kak?', menit(1))
  assert.match(jawab.balas, /Ini pilihan untuk ukuran/)

  // Balasan admin lebih dari 12 jam lalu: bot menjawab lagi. Batasnya bisa diatur.
  await m.db.waPesan.create({ data: { chatId: CHAT3, waId: 'c1', idPendek: 'C1', dariSaya: true, pengirim: 'admin', isi: 'oke', waktu: menit(-13 * 60) } })
  assert.equal((await m.proses.balasanAdminTerakhir(CHAT3))?.toISOString(), menit(-13 * 60).toISOString())
  const s = await m.db.setting.findUniqueOrThrow({ where: { key: 'bot' } })
  await m.db.setting.update({ where: { key: 'bot' }, data: { value: JSON.stringify({ ...JSON.parse(s.value), adminDiamJam: 14 }) } })
  const diam14 = await kirim(CHAT3, 'butuh 2', menit(2))
  assert.equal(diam14.balas, '')
  await m.db.setting.update({ where: { key: 'bot' }, data: { value: s.value } })
})

test('tanya stok ke admin (bawaan menyala): merek by order tanpa baris di Stok ban', async () => {
  await m.db.brand.create({ data: { name: 'Omega Contoh', byOrder: true } })
  const CHAT4 = '6285700000004@c.us'
  const a = await kirim(CHAT4, 'Halo kak Cabang Contoh Batu, ada omega 185/65 R15? butuh 4', menit(0))
  assert.equal(a.balas, 'Sebentar ya kak, tim kami akan menjawab chat ini.')
  assert.ok(a.log?.handoff)
  const ke = await m.db.botLog.findFirstOrThrow({ where: { reason: 'ringkasan untuk admin', sender: '6281100000001' }, orderBy: { id: 'desc' } })
  assert.ok(ke.reply.startsWith('Mohon dicek, apakah stok Omega Contoh ukuran 185/65 R15 ada? Kalau habis, perlu dicarikan di distributor.'), ke.reply)
  for (const baris of ['Pelanggan: 6285700000004', 'Jumlah: 4 ban', 'Pertanyaan: Halo kak Cabang Contoh Batu, ada omega 185/65 R15? butuh 4']) assert.ok(ke.reply.includes(baris), baris)
  const conv = await m.db.botConversation.findFirstOrThrow({ where: { chatId: CHAT4 } })
  assert.equal(conv.status, 'DISERAHKAN')
  const lagi = await kirim(CHAT4, 'gimana kak?', menit(3))
  assert.equal(lagi.balas, '', 'bot diam sesudah diserahkan')
})
