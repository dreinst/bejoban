// Alur "kenalkan tipe dulu, stok hanya kalau ditanya": pengenal pemicu, topik 2 jam, aturan diam admin,
// merek stok 0 disembunyikan, angka stok hanya saat kurang, dan stok cabang lain.
// Semua merek, harga, stok, dan nomor di sini karangan (contoh), bukan data toko.
import test from 'node:test'
import assert from 'node:assert/strict'
import { buangBarisKosong, handle, type BotContext, type Outcome, type Tire } from '../src/lib/bot/engine'
import { bacaTopik, isTanyaStok, kolomTopik, parseJumlah, parseNomorPilihan, topikBerlaku, type Topik } from '../src/lib/bot/jumlah'
import { adminBaruMembalas } from '../src/lib/bot/policy'
import { DEFAULT_TEMPLATES } from '../src/lib/bot/templates'

let id = 0
const ban = (sizeNorm: string, brand: string, price: number | null, stock: number, cabang: string | null, discount = 0, note = ''): Tire => ({
  id: ++id,
  ring: Number(sizeNorm.slice(-2)),
  sizeRaw: sizeNorm,
  sizeNorm,
  brand,
  price,
  discount,
  stock,
  note,
  cabang,
})
const U = '185/65R15'
const tires: Tire[] = [
  ban(U, 'Alfa Contoh', 570000, 5, 'batu', 50000),
  ban(U, 'Alfa Contoh', 570000, 3, 'karanglo', 50000),
  ban(U, 'Beta Elite', 615000, 2, 'batu'),
  ban(U, 'Beta Elite', 615000, 2, 'karanglo'),
  ban(U, 'Gamma Kinergy', 680000, 0, 'batu'),
  ban(U, 'Gamma Kinergy', 680000, 6, 'karanglo'),
  ban(U, 'Delta Nol', 500000, 0, 'batu'), // stok 0 di semua cabang: tidak disebut
  ban(U, 'Delta Nol', 500000, 0, 'karanglo'),
  ban(U, 'Omega Prima', 900000, 0, 'batu'), // merek by order: tetap disebut, "pesan dulu"
  ban(U, 'Zeta Kosong', null, 4, 'batu'), // harga kosong: tidak ditawarkan
  ban('195/65R15', 'Alfa Contoh', 650000, 4, 'batu'),
  ban('195/65R15', 'Beta Elite', 700000, 1, 'karanglo'),
]
const ctx: BotContext = {
  branches: [{ slug: 'batu', name: 'Bejo Ban Batu (Contoh)' }, { slug: 'karanglo', name: 'Bejo Ban Karanglo' }],
  adminNumbers: { batu: '6281100000001', karanglo: '6281100000002' },
  ownerNumber: '6281100000009',
  stokPerCabang: true,
  byOrderBrands: ['Omega'],
}
const BATU = 'Halo kak Bejo Ban Batu, '

// Satu percakapan: tiap balasan membawa topik dan pertanyaan cabang ke pesan berikutnya, seperti worker.
function chat(known = '', c: BotContext = ctx, data: Tire[] = tires) {
  let topik: Topik | null = null
  let awaiting: BotContext['awaiting'] = null
  return (text: string): Outcome => {
    const o = handle(text, data, { ...c, knownBranch: known || undefined, topik, awaiting })
    if (o.topik !== undefined) topik = o.topik
    awaiting = o.kind === 'tanya_cabang' ? o.awaiting : null
    if (o.branchChosen) known = o.branchChosen
    return o
  }
}

// ---------- Pengenal jumlah: kalimat santai gaya pelanggan ----------

test('jumlah dari kalimat santai pelanggan (angka, kata bilangan, set, pasang, salah ketik, bahasa Jawa)', () => {
  const kasus: [string, number | null][] = [
    ['4', 4],
    ['4 kak', 4],
    ['butuh 4', 4],
    ['butuh 4 ban kak', 4],
    ['butuh empat', 4],
    ['mau ambil dua aja', 2],
    ['dua', 2],
    ['sepasang', 2],
    ['sepasang aja min', 2],
    ['1 set', 4],
    ['satu set kak', 4],
    ['seset', 4],
    ['setengah set', 2],
    ['2 pasang', 4],
    ['sebiji aja', 1],
    ['cuma satu kak', 1],
    ['butuh 2 biji', 2],
    ['4pcs', 4],
    ['ganti 4 roda', 4],
    ['papat wae', 4],
    ['loro ae mas', 2],
    ['butuh papat', 4],
    ['ono 2 ra?', 2],
    ['ada 4 gak kak?', 4],
    ['ready 4?', 4],
    ['kalo 2 ada?', 2],
    ['butuh 4 ban 185/65 R15', 4],
    ['185/65 r15 2 biji', 2],
    ['butuh empt', 4], // salah ketik empat
    ['buat 4 ban ya', 4],
    ['ada berapa stoknya?', null],
    ['ada stoknya?', null],
    ['ring 15 ada?', null],
    ['185/65 R15', null],
    ['harga 600rb ya kak', null],
    ['dot 2023 ya', null],
    ['15', null], // ring, bukan jumlah
    ['nomor saya 081234567890', null],
  ]
  for (const [teks, n] of kasus) assert.equal(parseJumlah(teks, true), n, teks)
})

test('jumlah ketat: angka polos tidak dihitung kalau bot tidak sedang menunggu jumlah', () => {
  assert.equal(parseJumlah('2', false), null)
  assert.equal(parseJumlah('dua', false), null)
  assert.equal(parseJumlah('butuh 2', false), 2)
  assert.equal(parseJumlah('2 ban', false), 2)
  assert.equal(parseJumlah('sepasang', false), 2)
})

test('tanya ketersediaan tanpa jumlah', () => {
  for (const s of ['ada stoknya?', 'ada stok kak?', 'ready kak?', 'redi gak', 'masih ada?', 'ada ga kak', 'ono ra?', 'onok ta', 'enek po?', 'ada berapa stoknya?', 'stock ready?', 'kosong ya?'])
    assert.ok(isTanyaStok(s), s)
  for (const s of ['ada promo?', 'makasih kak', 'oke', 'alamatnya dimana']) assert.ok(!isTanyaStok(s), s)
})

test('nomor urut pilihan: kata urutan selalu, angka polos hanya kalau daftarnya bernomor', () => {
  assert.equal(parseNomorPilihan('yang kedua', 3, false), 2)
  assert.equal(parseNomorPilihan('nomor 3 kak', 3, false), 3)
  assert.equal(parseNomorPilihan('no.1', 3, false), 1)
  assert.equal(parseNomorPilihan('pilih 2', 3, false), 2)
  assert.equal(parseNomorPilihan('yang terakhir', 3, false), 3)
  assert.equal(parseNomorPilihan('yang paling murah', 3, false), 1)
  assert.equal(parseNomorPilihan('2', 3, false), null)
  assert.equal(parseNomorPilihan('2', 3, true), 2)
  assert.equal(parseNomorPilihan('2 aja', 3, true), 2)
  assert.equal(parseNomorPilihan('5', 3, true), null, 'di luar daftar')
  assert.equal(parseNomorPilihan('yang 2 ban', 3, false), null, '"2 ban" adalah jumlah')
})

// ---------- Jawaban pertama ----------

test('jawaban pertama: pilihan merek dan harga tanpa stok, urut harga, merek stok 0 disembunyikan', () => {
  const o = handle(BATU + 'ada ban 185/65 R15?', tires, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.equal(o.status, 'DIJAWAB_BOT')
  assert.match(o.reply, /^Ini pilihan untuk ukuran 185\/65 R15, kak:/)
  assert.ok(o.reply.includes('- Alfa Contoh: Rp 520.000 (harga asal Rp 570.000, potongan Rp 50.000)'))
  assert.ok(o.reply.includes('- Beta Elite: Rp 615.000'))
  assert.ok(o.reply.includes('- Gamma Kinergy: Rp 680.000'), 'stok hanya di cabang lain tetap ditawarkan')
  assert.ok(!o.reply.includes('Delta Nol'), 'stok 0 di semua cabang tidak disebut')
  assert.ok(!o.reply.includes('Zeta'), 'harga kosong tidak ditawarkan')
  assert.ok(o.reply.includes('- Omega Prima: Rp 900.000 (pesan dulu)'), 'by order tetap disebut dengan tanda')
  assert.ok(!/stok\s*\d|siap|tinggal/i.test(o.reply.replace('cekkan stoknya', '')), 'tidak menyebut stok')
  assert.ok(o.reply.endsWith('Kakak butuh berapa? Agar kami cekkan stoknya.'))
  assert.ok(o.reply.indexOf('Alfa') < o.reply.indexOf('Beta') && o.reply.indexOf('Beta') < o.reply.indexOf('Gamma'), 'urut harga termurah')
  assert.deepEqual(o.topik?.items.map((i) => i.merek), ['Alfa Contoh', 'Beta Elite', 'Gamma Kinergy', 'Omega Prima'])
  assert.equal(o.topik?.tahap, 'jumlah')
})

test('jawaban pertama tidak menanyakan cabang walau stok tercatat per cabang', () => {
  const o = handle('ada ban 185/65 R15?', tires, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.equal(o.awaiting, null)
})

// ---------- Percakapan lengkap ----------

test('tanya ukuran, "ada stoknya?", "4", lalu pilih merek: serah ke admin cabang dengan ringkasan lengkap', () => {
  const kirim = chat('batu')
  assert.equal(kirim('ada ban 185/65 R15?').kind, 'pilihan_tipe')
  const tanya = kirim('ada stoknya kak?')
  assert.equal(tanya.kind, 'tanya_jumlah')
  assert.match(tanya.reply, /butuh berapa ban untuk ukuran 185\/65 R15/)
  const stok = kirim('4')
  assert.equal(stok.kind, 'stok_jumlah')
  assert.match(stok.reply, /^Untuk 4 ban ukuran 185\/65 R15 di Bejo Ban Batu, kak:/)
  assert.ok(stok.reply.includes('1. Alfa Contoh: Rp 520.000 (harga asal Rp 570.000, potongan Rp 50.000), siap'), 'cukup: hanya "siap", tanpa angka')
  assert.ok(stok.reply.includes('2. Beta Elite: Rp 615.000, tinggal 2, 2 lagi bisa diambilkan dari Karanglo'))
  assert.ok(stok.reply.includes('3. Gamma Kinergy: Rp 680.000, 4 bisa diambilkan dari Karanglo'))
  assert.ok(stok.reply.includes('4. Omega Prima: Rp 900.000, pesan dulu'))
  assert.ok(!/siap \(|stok 5/.test(stok.reply), 'angka stok yang cukup tidak disebut')
  assert.equal(stok.topik?.tahap, 'merek')
  const serah = kirim('alfa aja kak')
  assert.equal(serah.kind, 'serah')
  assert.equal(serah.status, 'DISERAHKAN')
  assert.equal(serah.adminNumber, '6281100000001')
  assert.match(serah.reply, /Alfa Contoh ukuran 185\/65 R15 untuk 4 ban \(siap\)/)
  const note = serah.adminNote ?? ''
  for (const baris of ['Cabang: Bejo Ban Batu', 'Ukuran: 185/65 R15', 'Merek: Alfa Contoh', 'Jumlah: 4 ban']) assert.ok(note.includes(baris), baris)
  assert.equal(serah.topik, null, 'topik dilupakan sesudah diserahkan')
})

test('pilih merek dengan nomor urut di daftar stok bernomor', () => {
  const kirim = chat('batu')
  kirim('185/65 R15')
  kirim('butuh dua')
  const o = kirim('2')
  assert.equal(o.kind, 'serah')
  assert.ok(o.adminNote?.includes('Merek: Beta Elite'))
  assert.ok(o.adminNote?.includes('Jumlah: 2 ban'))
  assert.match(o.reply, /\(siap\)/)
})

test('pilih merek sebelum jumlah: bot menanyakan jumlah, lalu langsung diserahkan', () => {
  const kirim = chat('batu')
  kirim('ada 185/65 R15?')
  const tanya = kirim('yang gamma kak')
  assert.equal(tanya.kind, 'tanya_jumlah')
  assert.equal(tanya.topik?.tahap, 'dipilih')
  const o = kirim('sepasang')
  assert.equal(o.kind, 'serah')
  assert.match(o.reply, /Gamma Kinergy ukuran 185\/65 R15 untuk 2 ban \(2 bisa diambilkan dari Karanglo\)/)
  assert.ok(o.adminNote?.includes('Jumlah: 2 ban'))
})

test('pintasan: jumlah di pesan pertama langsung cek stok', () => {
  const o = handle('butuh 4 ban 185/65 R15', tires, { ...ctx, knownBranch: 'batu' })
  assert.equal(o.kind, 'stok_jumlah')
  assert.ok(o.reply.includes('Alfa Contoh: Rp 520.000 (harga asal Rp 570.000, potongan Rp 50.000), siap'))
  assert.equal(o.topik?.jumlah, 4)
})

test('pintasan dengan merek: langsung diserahkan dengan merek dan jumlah', () => {
  const o = handle('butuh 4 alfa 185/65 R15 kak', tires, { ...ctx, knownBranch: 'karanglo' })
  assert.equal(o.kind, 'serah')
  assert.equal(o.adminNumber, '6281100000002')
  assert.match(o.reply, /untuk 4 ban \(tinggal 3, 1 lagi bisa diambilkan dari Batu\)/)
  assert.ok(o.adminNote?.includes('Merek: Alfa Contoh'))
})

test('cabang belum diketahui saat cek stok: ditanyakan di langkah itu, lalu dijawab sesuai cabang', () => {
  const kirim = chat()
  kirim('ada 185/65 R15?')
  const tanya = kirim('butuh 4')
  assert.equal(tanya.kind, 'tanya_cabang')
  assert.equal(tanya.awaiting?.action, 'jumlah')
  const o = kirim('2')
  assert.equal(o.kind, 'stok_jumlah')
  assert.match(o.reply, /di Bejo Ban Karanglo/)
  assert.ok(o.reply.includes('Gamma Kinergy: Rp 680.000, siap'))
  assert.ok(o.reply.includes('Alfa Contoh: Rp 520.000 (harga asal Rp 570.000, potongan Rp 50.000), tinggal 3, 1 lagi bisa diambilkan dari Batu'))
})

test('stok kurang di semua cabang: angka yang ada disebut', () => {
  const kirim = chat('batu')
  kirim('185/65 R15')
  const o = kirim('butuh 10')
  assert.ok(o.reply.includes('Alfa Contoh: Rp 520.000 (harga asal Rp 570.000, potongan Rp 50.000), tinggal 5, 3 lagi bisa diambilkan dari Karanglo'))
  assert.ok(o.reply.includes('Beta Elite: Rp 615.000, tinggal 2, 2 lagi bisa diambilkan dari Karanglo'))
})

test('kalimat stok cabang lain bisa diubah lewat templat', () => {
  const c = { ...ctx, templates: { ...DEFAULT_TEMPLATES, stokCabangLain: '{jumlah} bisa dikirim dari cabang lain' } }
  const o = handle('butuh 4 ban 185/65 R15', tires, { ...c, knownBranch: 'batu' })
  assert.ok(o.reply.includes('Beta Elite: Rp 615.000, tinggal 2, 2 lagi bisa dikirim dari cabang lain'))
  assert.ok(!o.reply.includes('Karanglo'))
})

test('stok per cabang mati: semua cabang dianggap satu stok, cabang tidak ditanyakan', () => {
  const o = handle('butuh 4 ban 185/65 R15', tires, { ...ctx, stokPerCabang: false })
  assert.equal(o.kind, 'stok_jumlah')
  assert.ok(o.reply.includes('Beta Elite: Rp 615.000, siap'))
  assert.ok(o.reply.includes('Gamma Kinergy: Rp 680.000, siap'))
})

test('dua ukuran sekaligus: daftar dikelompokkan per ukuran, nomor urut menyambung', () => {
  const kirim = chat('batu')
  const p = kirim('ada 185/65 R15 sama 195/65 R15?')
  assert.equal(p.kind, 'pilihan_tipe')
  assert.match(p.reply, /185\/65 R15:\n- Alfa Contoh/)
  assert.match(p.reply, /195\/65 R15:\n- Alfa Contoh: Rp 650.000/)
  const s = kirim('2')
  assert.equal(s.kind, 'stok_jumlah')
  assert.match(s.reply, /5\. Alfa Contoh: Rp 650\.000, siap/)
  assert.match(s.reply, /6\. Beta Elite: Rp 700\.000, 1 bisa diambilkan dari Karanglo/)
})

test('merek lain di ukuran yang sama sesudah daftar dikirim: dicari di ukuran itu', () => {
  const kirim = chat('batu')
  kirim('185/65 R15')
  const o = kirim('kalau delta ada?')
  assert.equal(o.kind, 'serah', 'stok 0 di semua cabang: diserahkan, tidak menjawab harga')
  assert.ok(o.adminNote?.includes('Ukuran: 185/65 R15'))
})

test('pertanyaan jasa di tengah percakapan tidak menghapus topik ban', () => {
  const services = [{ id: 1, groupName: 'Spooring', name: 'Spooring', variant: '', ringMin: null, ringMax: null, minDiameter: null, price: 100000, unit: '', altLabel: '', altPrice: null, note: '', keywords: 'spooring' }]
  const j = handle('spooring berapa?', tires, { ...ctx, knownBranch: 'batu', services, topik: { ukuran: [U], items: [{ ukuran: U, label: '185/65 R15', merek: 'Alfa Contoh' }], jumlah: null, tahap: 'jumlah' } })
  assert.equal(j.kind, 'jasa_ada')
  assert.equal(j.topik, undefined, 'topik tidak berubah')
})

test('tanpa topik: "ada stoknya?" atau "butuh 4" dijawab minta ukuran', () => {
  assert.equal(handle('ada stoknya kak?', tires, ctx).kind, 'tanya_ukuran')
  assert.equal(handle('butuh 4 ban', tires, ctx).kind, 'tanya_ukuran')
})

test('ringkasan admin: baris yang isiannya kosong tidak ikut terkirim', () => {
  const o = handle(BATU + 'bisa kredit?', tires, ctx)
  assert.equal(o.kind, 'serah')
  assert.ok(!/^Merek:/m.test(o.adminNote ?? ''))
  assert.ok(!/^Jumlah:/m.test(o.adminNote ?? ''))
  assert.ok(o.adminNote?.includes('Pertanyaan: '))
  assert.equal(buangBarisKosong('A: 1\nB: \nC: 3'), 'A: 1\nC: 3')
})

// ---------- Topik 2 jam ----------

test('topik diingat 2 jam sejak balasan bot, sesudah itu pesan berikutnya dianggap pertanyaan baru', () => {
  const t0 = new Date('2026-12-02T03:00:00Z')
  const t: Topik = { ukuran: [U], items: [{ ukuran: U, label: '185/65 R15', merek: 'Alfa Contoh' }], jumlah: null, tahap: 'jumlah' }
  const kolom = kolomTopik(t, t0)
  assert.equal(kolom.topikSampai?.toISOString(), '2026-12-02T05:00:00.000Z')
  assert.deepEqual(bacaTopik(kolom, new Date('2026-12-02T04:59:00Z')), t)
  assert.equal(bacaTopik(kolom, new Date('2026-12-02T05:00:01Z')), null)
  assert.equal(topikBerlaku(null, t0), false)
  assert.equal(bacaTopik({ ...kolom, topikMerek: '{rusak' }, t0), null, 'isi kolom rusak dianggap tanpa topik')
  // Tanpa topik, "4" tidak lagi berarti jumlah ban.
  const baru = handle('4', tires, { ...ctx, knownBranch: 'batu', topik: bacaTopik(kolom, new Date('2026-12-02T06:00:00Z')) })
  assert.notEqual(baru.kind, 'stok_jumlah')
})

// ---------- Diam sesudah admin membalas ----------

test('bot diam di chat yang dibalas admin dari HP dalam 12 jam terakhir', () => {
  const now = new Date('2026-12-02T10:00:00Z')
  assert.equal(adminBaruMembalas(new Date('2026-12-01T22:30:00Z'), now, 12), true, '11,5 jam lalu')
  assert.equal(adminBaruMembalas(new Date('2026-12-01T21:59:00Z'), now, 12), false, 'lebih dari 12 jam')
  assert.equal(adminBaruMembalas(null, now, 12), false, 'admin belum pernah membalas')
  assert.equal(adminBaruMembalas(new Date('2026-12-02T08:00:00Z'), now, 1), false, 'batas jam bisa diatur')
})

// ---------- Merek atau ring tanpa ukuran lengkap (3 Desember 2026) ----------

test('merek tanpa ukuran: tipe dan harga per ukuran tanpa stok, lalu jumlah dicek seperti biasa', () => {
  const kirim = chat('batu')
  const p = kirim('ada alfa kak?')
  assert.equal(p.kind, 'pilihan_tipe')
  assert.match(p.reply, /185\/65 R15:\n- Alfa Contoh: Rp 520\.000 \(harga asal Rp 570\.000, potongan Rp 50\.000\)/)
  assert.match(p.reply, /195\/65 R15:\n- Alfa Contoh: Rp 650\.000/)
  assert.ok(!/stok \d|siap|tinggal/.test(p.reply.replace('cekkan stoknya', '')), 'tanpa stok')
  assert.deepEqual(p.topik?.ukuran, ['185/65R15', '195/65R15'])
  const s = kirim('butuh 4')
  assert.equal(s.kind, 'stok_jumlah')
  assert.match(s.reply, /1\. Alfa Contoh: .*siap/)
  assert.match(s.reply, /2\. Alfa Contoh: Rp 650\.000, siap/)
})

test('ring tanpa ukuran: daftar tipe tanpa stok, cabang tidak ditanyakan dulu', () => {
  const o = handle('ring 15 ada apa aja?', tires, ctx)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.equal(o.awaiting, null)
  assert.ok(o.reply.includes('Beta Elite') && o.reply.includes('Gamma Kinergy') && !o.reply.includes('Delta'))
})

test('merek atau ring dengan pilihan terlalu banyak: minta ukuran lengkap', () => {
  const banyak = Array.from({ length: 9 }, (_, i) => ban(`1${70 + i}/65R14`, 'Alfa Contoh', 500000, 3, 'batu'))
  const o = handle('ada alfa ring 14?', banyak, { ...ctx, knownBranch: 'batu' })
  assert.equal(o.kind, 'tanya_ukuran')
  assert.ok(!o.reply.includes('Rp'))
  assert.equal(o.topik, null)
})

test('merek tanpa ukuran dengan jumlah dan satu pilihan: langsung diserahkan', () => {
  const o = handle('butuh 2 gamma kak', tires, { ...ctx, knownBranch: 'karanglo' })
  assert.equal(o.kind, 'serah')
  assert.match(o.reply, /Gamma Kinergy ukuran 185\/65 R15 untuk 2 ban \(siap\)/)
})

// ---------- Tanya stok ke admin (saklar, bawaan menyala di Pengaturan bot) ----------

const ctxTanya: BotContext = { ...ctx, tanyaStokKeAdmin: true, byOrderBrands: ['Omega', 'Falken'], merekDikenal: ['Alfa', 'Beta', 'Omega', 'Falken', 'Bridgestone'] }
const TUNGGU = 'Sebentar ya kak, tim kami akan menjawab chat ini.'

test('tanya admin: merek by order yang belum ada di Stok ban', () => {
  const o = handle(BATU + 'ada falken 185/65 R15? butuh 4', tires, ctxTanya)
  assert.equal(o.kind, 'serah')
  assert.equal(o.status, 'DISERAHKAN')
  assert.equal(o.reply, TUNGGU)
  assert.equal(o.adminNumber, '6281100000001')
  const n = o.adminNote ?? ''
  assert.ok(n.startsWith('Mohon dicek, apakah stok Falken ukuran 185/65 R15 ada? Kalau habis, perlu dicarikan di distributor.'), n)
  for (const b of ['Cabang: Bejo Ban Batu', 'Ukuran: 185/65 R15', 'Merek: Falken', 'Jumlah: 4 ban', 'Pertanyaan: Halo kak Bejo Ban Batu, ada falken 185/65 R15? butuh 4']) assert.ok(n.includes(b), b)
  assert.equal(o.topik, null)
})

test('tanya admin: merek yang tidak ada di daftar stok dan ukuran yang tidak ada di daftar', () => {
  const m = handle(BATU + 'ada bridgestone 185/65 R15?', tires, ctxTanya)
  assert.equal(m.reply, TUNGGU)
  assert.ok(m.adminNote?.includes('stok Bridgestone ukuran 185/65 R15 ada?'))
  const u = handle(BATU + 'ada 205/45 R17?', tires, ctxTanya)
  assert.equal(u.reply, TUNGGU)
  assert.ok(u.adminNote?.includes('apakah stok ukuran 205/45 R17 ada?'))
  assert.ok(!/^Merek:/m.test(u.adminNote ?? ''), 'merek tidak disebut: barisnya dibuang')
})

test('tanya admin: merek yang diminta stoknya 0 di semua cabang, nomor admin kosong jatuh ke owner', () => {
  const o = handle('ada delta 185/65 R15 kak?', tires, { ...ctxTanya, knownBranch: 'karanglo', adminNumbers: {} })
  assert.equal(o.reply, TUNGGU)
  assert.equal(o.adminNumber, '6281100000009')
  assert.ok(o.adminNote?.includes('stok Delta Nol ukuran 185/65 R15 ada?'))
  // Merek tanpa ukuran yang stoknya 0: juga ditanyakan ke admin.
  const r = handle('ada delta?', tires, { ...ctxTanya, knownBranch: 'batu' })
  assert.equal(r.reply, TUNGGU)
  assert.ok(r.adminNote?.includes('Merek: Delta Nol'))
})

test('tanya admin: cabang belum diketahui ditanyakan dulu, lalu admin cabang itu yang ditanya', () => {
  const tanya = handle('ada falken 185/65 R15?', tires, ctxTanya)
  assert.equal(tanya.kind, 'tanya_cabang')
  const o = handle('2', tires, { ...ctxTanya, awaiting: tanya.awaiting })
  assert.equal(o.reply, TUNGGU)
  assert.equal(o.adminNumber, '6281100000002')
})

test('tanya admin di tengah topik: merek lain yang tidak ada di ukuran itu', () => {
  const t = handle('ada 185/65 R15?', tires, { ...ctxTanya, knownBranch: 'batu' }).topik
  const o = handle('kalau bridgestone ada?', tires, { ...ctxTanya, knownBranch: 'batu', topik: t })
  assert.equal(o.reply, TUNGGU)
  assert.ok(o.adminNote?.includes('Ukuran: 185/65 R15'))
})

test('saklar tanya admin mati: perilaku lama', () => {
  const mati = { ...ctxTanya, tanyaStokKeAdmin: false }
  const b = handle(BATU + 'ada falken 185/65 R15?', tires, mati)
  assert.equal(b.kind, 'serah')
  assert.ok(b.reply.includes('bisa dipesan dulu'), 'templat Merek by order')
  const m = handle(BATU + 'ada bridgestone 185/65 R15?', tires, mati)
  assert.equal(m.kind, 'pilihan_tipe', 'merek yang tidak ada di data stok tidak dikenali seperti dulu')
  const u = handle(BATU + 'ada 205/45 R17?', tires, mati)
  assert.ok(u.reply.startsWith('Terima kasih kak'), 'templat Serah ke admin')
})

test('stok yang bisa dijawab tetap dijawab walau saklar tanya admin menyala', () => {
  const o = handle(BATU + 'ada 185/65 R15?', tires, ctxTanya)
  assert.equal(o.kind, 'pilihan_tipe')
  assert.ok(o.reply.includes('Omega Prima'), 'by order yang punya baris tetap ditawarkan "pesan dulu"')
})

test('merek disebut dengan satu pilihan: jumlah berikutnya langsung diserahkan', () => {
  const kirim = chat('karanglo')
  const p = kirim('ada gamma kak?')
  assert.equal(p.kind, 'pilihan_tipe')
  assert.equal(p.topik?.tahap, 'dipilih')
  const s = kirim('2')
  assert.equal(s.kind, 'serah')
  assert.match(s.reply, /Gamma Kinergy ukuran 185\/65 R15 untuk 2 ban/)
})
