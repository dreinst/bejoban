// Chatbot dengan stok per cabang dan merek by order. Semua angka dan merek karangan untuk tes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { handle, type BotContext, type Tire } from '../src/lib/bot/engine'

const t = (id: number, sizeNorm: string, brand: string, price: number | null, stock: number, cabang: string | null = null): Tire => ({
  id,
  ring: Number(/R(\d+)/.exec(sizeNorm)?.[1] ?? 0),
  sizeRaw: sizeNorm.replace('R', '-'),
  sizeNorm,
  brand,
  price,
  discount: 0,
  stock,
  note: '',
  cabang,
})

const ctx: BotContext = {
  branches: [{ slug: 'batu', name: 'Bejo Ban Batu (Contoh)' }, { slug: 'karanglo', name: 'Bejo Ban Karanglo', aliases: ['singosari'] }],
  adminNumbers: { batu: '6281100000001', karanglo: '6281100000002' },
  ownerNumber: '6281100000009',
  stokPerCabang: true,
  byOrderBrands: ['Falken', 'Maxxis'],
}

// Baris lama tanpa cabang.
const tanpa: Tire[] = [t(1, '185/65R15', 'Alfa Contoh', 600000, 5), t(2, '185/65R15', 'Beta Contoh', 550000, 0), t(3, '195/55R15', 'Alfa Contoh', 700000, 0)]
// Baris yang sudah ditetapkan cabangnya.
const bercabang: Tire[] = [
  t(11, '185/65R15', 'Alfa Contoh', 600000, 4, 'batu'),
  t(12, '185/65R15', 'Alfa Contoh', 615000, 7, 'karanglo'),
  t(13, '205/55R16', 'Gamma Contoh', 900000, 0, 'batu'),
  t(14, '205/55R16', 'Gamma Contoh', 950000, 3, 'karanglo'),
  t(15, '215/60R16', 'Delta Contoh', 800000, 0, 'batu'),
  t(16, '215/60R16', 'Delta Contoh', 800000, 0, 'karanglo'),
]

test('baris tanpa cabang: jawaban sama persis dengan saklar mati, cabang tidak ditanyakan', () => {
  for (const q of ['ada ban 185/65 R15?', 'Halo kak Bejo Ban Batu, ada 195/55 R15?', 'ada alfa?', 'mau pasang ban 185/65 R15 besok']) {
    const nyala = handle(q, tanpa, ctx)
    const mati = handle(q, tanpa, { ...ctx, stokPerCabang: false })
    assert.deepEqual(nyala, mati, q)
  }
  const o = handle('ada ban 185/65 R15?', tanpa, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.ok(o.reply.includes('- Alfa Contoh: Rp 600.000'))
})

test('baris bercabang: pilihan dan harga dulu tanpa cabang, cabang ditanyakan saat cek stok', () => {
  const o = handle('ada ban 185/65 R15?', bercabang, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.equal(o.awaiting, null)
  assert.ok(o.reply.includes('- Alfa Contoh: Rp 600.000, harga bisa beda per cabang'), 'harga dua cabang beda')
  assert.ok(!o.reply.includes('Gamma'), 'ukuran lain tidak ikut')

  const tanya = handle('butuh 2', bercabang, { ...ctx, topik: o.topik })
  assert.equal(tanya.kind, 'tanya_cabang')
  assert.equal(tanya.status, 'BARU')
  assert.ok(tanya.reply.includes('1. Bejo Ban Batu') && tanya.reply.includes('2. Bejo Ban Karanglo'))
  assert.deepEqual(tanya.awaiting, { action: 'jumlah', text: 'butuh 2' })

  // Pelanggan menjawab 2: harga dan stok Karanglo.
  const j = handle('2', bercabang, { ...ctx, topik: o.topik, awaiting: tanya.awaiting })
  assert.equal(j.kind, 'stok_jumlah')
  assert.equal(j.branchChosen, 'karanglo')
  assert.ok(j.reply.includes('Alfa Contoh: Rp 615.000, siap'))
  assert.ok(!j.reply.includes('Rp 600.000'), 'harga cabang lain tidak ikut')
})

test('cabang sudah diketahui dari pesan atau ingatan: langsung dijawab stok cabang itu', () => {
  const a = handle('Halo kak Bejo Ban Batu, ada 185/65 R15?', bercabang, ctx)
  assert.equal(a.kind, 'pilihan_tipe')
  assert.ok(a.reply.includes('- Alfa Contoh: Rp 600.000\n') && !a.reply.includes('615'))
  const b = handle('ada 185/65 R15?', bercabang, { ...ctx, knownBranch: 'karanglo' })
  assert.ok(b.reply.includes('- Alfa Contoh: Rp 615.000\n') && !b.reply.includes('600'))
})

test('campuran: baris tanpa cabang ikut dijawab bersama baris cabang pelanggan', () => {
  const rows = [...tanpa, ...bercabang]
  assert.equal(handle('ada 185/65 R15?', rows, ctx).kind, 'pilihan_tipe')
  // Batu: 5 tanpa cabang + 4 milik Batu = 9, cukup untuk 9 tanpa menyentuh Karanglo.
  const o = handle('butuh 9 ban 185/65 R15', rows, { ...ctx, knownBranch: 'batu' })
  assert.equal(o.kind, 'stok_jumlah')
  assert.ok(o.reply.includes('Alfa Contoh: Rp 600.000, siap'), o.reply)
  const p = handle('butuh 10 ban 185/65 R15', rows, { ...ctx, knownBranch: 'batu' })
  assert.ok(p.reply.includes('tinggal 9, 1 lagi bisa diambilkan dari Karanglo'), p.reply)
})

test('kosong di cabang pelanggan tapi ada di cabang lain: tetap ditawarkan, saat cek stok disebut bisa diambilkan', () => {
  const o = handle('Halo kak Bejo Ban Batu, ada 205/55 R16?', bercabang, ctx)
  assert.equal(o.kind, 'pilihan_tipe', 'merek hanya disembunyikan kalau stok 0 di semua cabang')
  assert.ok(o.reply.includes('- Gamma Contoh: Rp 900.000'), 'harga cabang pelanggan')
  const s = handle('2', bercabang, { ...ctx, knownBranch: 'batu', topik: o.topik })
  assert.equal(s.kind, 'stok_jumlah')
  assert.ok(s.reply.includes('Gamma Contoh: Rp 900.000, 2 bisa diambilkan dari Karanglo'))
})

test('semua cabang kosong: serah ke admin seperti biasa', () => {
  const o = handle('ada 215/60 R16?', bercabang, { ...ctx, knownBranch: 'karanglo' })
  assert.equal(o.kind, 'serah')
  assert.equal(o.adminNumber, '6281100000002')
  assert.ok(o.reply.startsWith('Terima kasih kak'))
  assert.ok(!o.reply.includes('tersedia di cabang'))
})

test('saklar mati: cabang diabaikan, semua baris satu stok seperti dulu', () => {
  const o = handle('butuh 11 ban 185/65 R15', bercabang, { ...ctx, stokPerCabang: false, knownBranch: 'batu' })
  assert.equal(o.kind, 'stok_jumlah')
  assert.ok(/Alfa Contoh: Rp 6\d\d\.000, siap/.test(o.reply), '4 + 7 dianggap satu stok')
  // Saklar mati: semua baris satu stok, jadi harga diambil dari baris yang punya stok (seperti jawaban lama yang
  // hanya menyebut baris stok lebih dari 0). Baris Batu 900.000 stoknya 0, jadi yang disebut 950.000.
  const b = handle('Halo kak Bejo Ban Batu, butuh 3 ban 205/55 R16', bercabang, { ...ctx, stokPerCabang: false })
  assert.ok(b.reply.includes('Gamma Contoh: Rp 950.000, siap'), 'stok Karanglo dianggap stok bersama')
})

test('pertanyaan cabang tidak dijawab: diserahkan ke owner tanpa menyebut stok bercabang', () => {
  // Merek yang stoknya 0 di semua cabang (pertanyaan merek atau ring yang masih bisa dijawab kini dijawab pilihan tanpa stok).
  const o = handle('halo?', bercabang, { ...ctx, awaiting: { action: 'stok', text: 'ada delta ring 16?' } })
  assert.equal(o.kind, 'serah')
  assert.equal(o.adminNumber, '6281100000009')
  assert.ok(!o.reply.includes('Rp'))
  // Cek stok sesuai jumlah yang menunggu cabang: diserahkan ke owner dengan keadaan stok tiap cabang.
  const topik = handle('ada 185/65 R15?', bercabang, ctx).topik
  const j = handle('halo?', bercabang, { ...ctx, topik, awaiting: { action: 'jumlah', text: 'butuh 4' } })
  assert.equal(j.kind, 'serah')
  assert.equal(j.adminNumber, '6281100000009')
  assert.ok(!j.reply.includes('Rp'))
  assert.ok(j.adminNote?.includes('Jumlah: 4 ban'))
  assert.ok(j.adminNote?.includes('Alfa Contoh 185/65 R15: Batu 4, Karanglo 7'), j.adminNote ?? '')
})

test('merek by order yang stoknya kosong: bisa dipesan dulu, diserahkan ke admin cabang', () => {
  const o = handle('Halo kak Bejo Ban Karanglo, ada falken 185/65 R15?', bercabang, ctx)
  assert.equal(o.kind, 'serah')
  assert.equal(o.status, 'DISERAHKAN')
  assert.equal(o.adminNumber, '6281100000002')
  assert.ok(o.reply.includes('Falken') && o.reply.includes('bisa dipesan dulu') && o.reply.includes('185/65 R15'))
  assert.ok(!o.reply.includes('Rp'), 'merek lain tidak ditawarkan')
  assert.ok(o.adminNote?.includes('merek by order: Falken'))

  // Cabang belum diketahui: tanya cabang dulu, lalu jawaban by order untuk cabang pilihan.
  const ask = handle('ada maxxis ring 15?', tanpa, ctx)
  assert.equal(ask.kind, 'tanya_cabang')
  const done = handle('1', tanpa, { ...ctx, awaiting: ask.awaiting })
  assert.equal(done.kind, 'serah')
  assert.equal(done.adminNumber, '6281100000001')
  assert.ok(done.reply.includes('Maxxis') && done.reply.includes('ring 15'))
})

test('merek by order yang ternyata ada stoknya dijawab biasa', () => {
  const rows = [...tanpa, t(30, '185/65R15', 'Falken Contoh', 650000, 2)]
  const o = handle('Bejo Ban Batu, ada falken 185/65 R15?', rows, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.ok(o.reply.includes('- Falken Contoh: Rp 650.000\n'), 'ada stok: tanpa tanda pesan dulu')
  assert.ok(!o.reply.includes('Alfa Contoh'))
})
