// Templat pesan bot. Semua kalimat bot berasal dari sini dan bisa diedit admin.
import { renderTemplate } from '../text/template'

export const TEMPLATE_KEYS = [
  'sapaan',
  'tanyaUkuran',
  'pilihanTipe',
  'tanyaJumlah',
  'stokJumlah',
  'stokCabangLain',
  'merekDipilih',
  'stokAda',
  'jasaAda',
  'tanyaCabang',
  'cabangDiganti',
  'serahAdmin',
  'tersediaCabangLain',
  'merekByOrder',
  'tanyaAdminPelanggan',
  'ringkasanAdmin',
  'tanyaAdminStok',
  'ongkirHasil',
  'ongkirTanpaTarif',
  'ongkirPilihLokasi',
  'ongkirKurang',
  'ongkirGagal',
  'penutupTidakTersedia',
  'diLuarJam',
] as const
export type TemplateKey = (typeof TEMPLATE_KEYS)[number]
export type Templates = Record<TemplateKey, string>

export const TEMPLATE_INFO: Record<TemplateKey, { label: string; when: string; vars: string[] }> = {
  sapaan: { label: 'Sapaan', when: 'Pesan pembuka dari tombol situs, belum menyebut ukuran.', vars: ['cabang'] },
  tanyaUkuran: { label: 'Minta ukuran', when: 'Pelanggan bertanya stok atau harga tanpa ukuran yang jelas.', vars: ['cabang'] },
  pilihanTipe: {
    label: 'Pilihan tipe',
    when: 'Jawaban pertama saat pelanggan menyebut ukuran. Berisi merek dan harga tanpa stok. Merek yang stoknya 0 di semua cabang tidak disebut, kecuali merek by order (ditandai "pesan dulu").',
    vars: ['cabang', 'ukuran', 'daftar'],
  },
  tanyaJumlah: { label: 'Tanya jumlah', when: 'Pelanggan bertanya stok atau ketersediaan tanpa menyebut jumlah ban.', vars: ['cabang', 'ukuran'] },
  stokJumlah: {
    label: 'Jawaban stok sesuai jumlah',
    when: 'Pelanggan menyebut jumlah ban. Tiap merek ditulis "siap" kalau cukup; angka stok hanya muncul kalau kurang dari jumlah yang diminta.',
    vars: ['cabang', 'ukuran', 'jumlah', 'daftar'],
  },
  stokCabangLain: {
    label: 'Bantuan stok cabang lain',
    when: 'Potongan kalimat di baris merek saat stok cabang pelanggan kurang tapi cabang lain punya. Kosongkan nama cabang di sini kalau tidak ingin menyebutnya.',
    vars: ['jumlah', 'cabangLain'],
  },
  merekDipilih: {
    label: 'Merek dipilih',
    when: 'Pelanggan sudah memilih merek dan jumlahnya sudah diketahui. Percakapan lalu diserahkan ke admin cabang.',
    vars: ['cabang', 'ukuran', 'merek', 'jumlah', 'stok'],
  },
  stokAda: { label: 'Jawaban stok ada', when: 'Pelanggan menyebut merek atau ring tanpa ukuran lengkap dan hasilnya sedikit. Harga dan stok diambil dari Stok ban.', vars: ['cabang', 'ukuran', 'daftar'] },
  jasaAda: { label: 'Jawaban harga jasa', when: 'Jasa (spooring, balance, nitrogen, dan lain-lain) ada di daftar Harga jasa.', vars: ['cabang', 'jasa', 'daftar'] },
  tanyaCabang: { label: 'Tanya cabang', when: 'Dikirim kalau cabang belum diketahui, sebelum menyebut stok yang tercatat per cabang atau sebelum serah terima. Jawaban berupa angka.', vars: ['pilihan'] },
  cabangDiganti: { label: 'Cabang diganti', when: 'Pelanggan memilih atau mengganti cabang.', vars: ['cabang'] },
  serahAdmin: { label: 'Serah ke admin', when: 'Tidak ada, stok 0, harga kosong, atau pesan tidak dikenali. Dikirim ke pelanggan.', vars: ['cabang', 'ukuran'] },
  tersediaCabangLain: {
    label: 'Tersedia di cabang lain',
    when: 'Stok per cabang menyala, stok di cabang pelanggan kosong tapi cabang lain punya. Tidak menyebut angka stok atau harga cabang lain, lalu diserahkan ke admin cabang pelanggan.',
    vars: ['cabang', 'cabangLain', 'ukuran'],
  },
  merekByOrder: {
    label: 'Merek by order',
    when: 'Pelanggan menanyakan merek berstatus by order (diatur di Situs, tab Merek) dan stoknya kosong. Lalu diserahkan ke admin cabang.',
    vars: ['merek', 'cabang', 'ukuran'],
  },
  tanyaAdminPelanggan: {
    label: 'Stok dicek admin',
    when: 'Saklar "Tanya stok ke admin" menyala dan barangnya tidak bisa dijawab dari stok: merek by order yang belum ada di Stok ban, ukuran atau merek yang tidak ada di daftar, atau merek yang diminta stoknya 0 di semua cabang. Dikirim ke pelanggan, lalu admin cabang ditanya stoknya.',
    vars: ['cabang', 'ukuran', 'merek', 'barang'],
  },
  tanyaAdminStok: {
    label: 'Tanya stok ke admin',
    when: 'Dikirim ke nomor admin cabang (atau owner kalau nomor admin kosong) bersamaan dengan templat Stok dicek admin. Baris yang isiannya kosong tidak ikut terkirim.',
    vars: ['cabang', 'pelanggan', 'ukuran', 'merek', 'barang', 'jumlah', 'pertanyaan', 'hasil'],
  },
  ringkasanAdmin: {
    label: 'Ringkasan untuk admin',
    when: 'Dikirim ke nomor admin atau owner saat percakapan diserahkan. Baris yang isiannya kosong (mis. merek belum dipilih) tidak ikut terkirim.',
    vars: ['cabang', 'pelanggan', 'ukuran', 'merek', 'jumlah', 'pertanyaan', 'hasil'],
  },
  ongkirHasil: {
    label: 'Ongkir untuk admin',
    when: 'Saklar "Ongkir lewat chat untuk admin" menyala dan nomor admin cabang atau owner menanyakan ongkir ke nomor bot. Angkanya sama dengan menu Ongkir.',
    vars: ['barang', 'asal', 'lokasi', 'beratDitagih', 'daftar', 'catatan', 'ketepatan', 'jarak', 'berat'],
  },
  ongkirTanpaTarif: {
    label: 'Ongkir: tarif kota belum diisi',
    when: 'Sama dengan Ongkir untuk admin, tetapi kedua ekspedisi belum punya tarif untuk kota tujuan, jadi biayanya tidak bisa dihitung.',
    vars: ['barang', 'asal', 'kota'],
  },
  ongkirPilihLokasi: { label: 'Ongkir: pilih lokasi', when: 'Lokasi tujuan yang ditulis admin punya beberapa kemungkinan. Admin membalas dengan nomor.', vars: ['cari', 'daftar'] },
  ongkirKurang: { label: 'Ongkir: data kurang', when: 'Pesan ongkir dari admin belum menyebut tujuan, barang, atau ukuran ban.', vars: ['pertanyaan'] },
  ongkirGagal: { label: 'Ongkir: lokasi tidak ketemu', when: 'Lokasi tujuan tidak ditemukan, atau layanan peta sedang tidak bisa dihubungi.', vars: ['cari', 'alasan'] },
  penutupTidakTersedia: { label: 'Penutup tidak tersedia', when: 'Dikirim saat admin menandai barang tidak tersedia.', vars: ['cabang', 'ukuran'] },
  diLuarJam: { label: 'Di luar jam aktif', when: 'Pesan masuk di luar jam aktif bot.', vars: ['cabang', 'jamBuka'] },
}

// Nama variabel untuk tampilan: "nomorAdmin" menjadi "nomor admin". Isi templat tetap memakai {nomorAdmin}.
export const namaVariabel = (v: string) => v.replace(/([A-Z])/g, ' $1').toLowerCase()

// Isian "{nama}" di teks yang bukan isian otomatis milik templat itu. Isian seperti ini tidak diisi bot dan hilang dari pesan.
export function isianTakDikenal(teks: string, dikenal: readonly string[]): string[] {
  const dipakai = Array.from(teks.matchAll(/\{([^{}\s]+)\}/g), (m) => m[1])
  return [...new Set(dipakai.filter((v) => !dikenal.includes(v)))]
}

// Kalimat galat untuk isian yang tidak dikenal, menyebut isian mana yang boleh dipakai.
export function galatIsian(takDikenal: string[], dikenal: readonly string[]): string {
  const sebut = takDikenal.map((v) => `{${v}}`).join(', ')
  const boleh = dikenal.length ? dikenal.map((v) => `{${v}}`).join(', ') : 'tidak ada'
  return `Isian ${sebut} tidak dikenal. Isian yang bisa dipakai di sini: ${boleh}.`
}

// Templat yang dikirim ke admin atau owner; sisanya dikirim ke pelanggan.
export const TEMPLATE_KE_ADMIN: readonly TemplateKey[] = ['ringkasanAdmin', 'tanyaAdminStok', 'ongkirHasil', 'ongkirTanpaTarif', 'ongkirPilihLokasi', 'ongkirKurang', 'ongkirGagal']

export const DEFAULT_TEMPLATES: Templates = {
  sapaan: 'Halo kak, selamat datang di {cabang}. Kakak cari ban ukuran berapa? Contohnya 185/65 R15, nanti saya cek stok dan harganya.',
  tanyaUkuran: 'Boleh tahu ukuran bannya, kak? Contohnya 185/65 R15 atau 165-13, nanti saya cek stok dan harganya.',
  pilihanTipe: 'Ini pilihan untuk ukuran {ukuran}, kak:\n{daftar}\n\nKakak butuh berapa? Agar kami cekkan stoknya.',
  tanyaJumlah: 'Kakak butuh berapa ban untuk ukuran {ukuran}? Agar kami cekkan stoknya.',
  stokJumlah: 'Untuk {jumlah} ban ukuran {ukuran} di {cabang}, kak:\n{daftar}\n\nKakak mau yang mana? Sebut mereknya atau nomornya saja.',
  stokCabangLain: '{jumlah} bisa diambilkan dari {cabangLain}',
  merekDipilih: 'Siap kak, {merek} ukuran {ukuran} untuk {jumlah} ban ({stok}). Kami teruskan ke admin {cabang} untuk diproses, admin akan membalas di chat ini ya.',
  stokAda: 'Ini yang tersedia untuk ukuran {ukuran}, kak:\n{daftar}\nStok bisa berubah mengikuti kiriman distributor, jadi nanti dikonfirmasi lagi saat kakak pesan ya.',
  jasaAda: 'Untuk {jasa}, kak:\n{daftar}\nMau dijadwalkan ke {cabang}, kak?',
  tanyaCabang: 'Supaya admin yang membalas sesuai, kakak pilih cabangnya ya:\n{pilihan}\nBalas dengan angka saja, misalnya 1.',
  cabangDiganti: 'Siap kak, cabang kakak sekarang {cabang}.',
  serahAdmin: 'Terima kasih kak, pertanyaannya kami teruskan ke admin {cabang} untuk dicek langsung. Admin akan membalas di chat ini.',
  tersediaCabangLain: 'Mohon maaf kak, {ukuran} sedang kosong di {cabang}, tapi tersedia di cabang {cabangLain}. Pertanyaannya kami teruskan ke admin {cabang} supaya bisa dibantu, admin akan membalas di chat ini ya.',
  merekByOrder: 'Untuk {merek} ukuran {ukuran}, stoknya belum ada di {cabang}, kak, tapi bisa dipesan dulu. Pertanyaannya kami teruskan ke admin {cabang} untuk info harga dan perkiraan waktu datangnya, admin akan membalas di chat ini ya.',
  ringkasanAdmin: 'Ada pertanyaan yang perlu dijawab.\nCabang: {cabang}\nPelanggan: {pelanggan}\nUkuran: {ukuran}\nMerek: {merek}\nJumlah: {jumlah}\nPertanyaan: {pertanyaan}\nHasil pencarian: {hasil}',
  tanyaAdminPelanggan: 'Sebentar ya kak, tim kami akan menjawab chat ini.',
  tanyaAdminStok: 'Mohon dicek, apakah stok {barang} ada? Kalau habis, perlu dicarikan di distributor.\nCabang: {cabang}\nPelanggan: {pelanggan}\nUkuran: {ukuran}\nMerek: {merek}\nJumlah: {jumlah}\nPertanyaan: {pertanyaan}\nBalas pelanggan langsung di chat itu, bot sudah diam.',
  ongkirHasil: 'Estimasi ongkir {barang}\nDari: {asal}\nKe: {lokasi}\n{beratDitagih}\n\n{daftar}\n\n{catatan}',
  ongkirTanpaTarif: 'Ongkir {barang} dari {asal} ke {kota} belum bisa dihitung karena tarif {kota} belum diisi di menu Ongkir, tab Tarif.',
  ongkirPilihLokasi: 'Lokasi "{cari}" ada beberapa. Balas dengan nomornya:\n{daftar}',
  ongkirKurang: '{pertanyaan} Contoh: ongkir 4 ban 185/65 R15 ke Kepanjen.',
  ongkirGagal: 'Maaf, lokasi "{cari}" {alasan}. Coba tulis nama kecamatan atau kotanya saja, atau hitung di menu Ongkir.',
  penutupTidakTersedia: 'Mohon maaf kak, {ukuran} belum tersedia di {cabang} saat ini. Terima kasih sudah menghubungi kami, kabari saja kalau butuh ukuran lain ya.',
  diLuarJam: 'Halo kak, terima kasih sudah menghubungi {cabang}. Saat ini kami di luar jam layanan ({jamBuka}). Pesan kakak sudah kami terima dan akan dibalas pada jam buka ya.',
}

export const mergeTemplates = (saved: Partial<Templates> | null | undefined): Templates => {
  const out = { ...DEFAULT_TEMPLATES }
  for (const k of TEMPLATE_KEYS) if (typeof saved?.[k] === 'string' && saved[k]!.trim()) out[k] = saved[k]!.slice(0, 1000)
  return out
}

// Contoh isi variabel untuk pratinjau.
export const SAMPLE_VARS: Record<string, string> = {
  cabang: 'Bejo Ban Batu',
  ukuran: '185/65 R15',
  jasa: 'spooring',
  pilihan: '1. Bejo Ban Batu\n2. Bejo Ban Karanglo',
  daftar: '- Merek Contoh A: Rp 600.000, stok 5\n- Merek Contoh B: Rp 650.000 (harga asal Rp 700.000, potongan Rp 50.000), stok 2',
  pelanggan: '0857 0000 0000',
  pertanyaan: 'Halo kak Bejo Ban Batu, ada ban 185/65 R15?',
  hasil: 'Ukuran 185/65R15: stok 0 di semua baris (3 baris)',
  jamBuka: '08.00 sampai 17.00',
  cabangLain: 'Bejo Ban Karanglo',
  merek: 'Merek Contoh',
  jumlah: '4',
  stok: 'siap',
  barang: 'Merek Contoh ukuran 185/65 R15',
  asal: 'Bejo Ban Batu',
  lokasi: 'Kepanjen, Kabupaten Malang, Jawa Timur',
  kota: 'Malang',
  beratDitagih: 'Berat ditagih: 40 kg',
  ketepatan: 'sampai kecamatan, kota tarif "Malang"',
  jarak: 'sekitar 30 km garis lurus',
  berat: '36 kg, dari 4 ban R15 x 9 kg per ban',
  catatan: 'Estimasi, tarif final mengikuti agen.',
  cari: 'kepanjen',
  alasan: 'tidak ketemu',
}

export const preview = (tpl: string) => renderTemplate(tpl, SAMPLE_VARS)

// ---- Templat balasan otomatis media sosial (disalin admin, tanpa integrasi API) ----
export const CHANNELS = ['instagram', 'facebook', 'tiktok'] as const
export type Channel = (typeof CHANNELS)[number]
export const CHANNEL_LABEL: Record<Channel, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' }
export type Sosmed = Record<Channel, string>

export const DEFAULT_SOSMED: Sosmed = {
  instagram: 'Halo kak, terima kasih sudah menghubungi Bejo Ban. Untuk stok dan harga ban, silakan chat WhatsApp kami ya, pilih cabang yang terdekat:\n{tautanWa}',
  facebook: 'Halo kak, terima kasih sudah menghubungi Bejo Ban. Untuk stok dan harga ban, silakan chat WhatsApp kami ya, pilih cabang yang terdekat:\n{tautanWa}',
  tiktok: 'Halo kak, terima kasih sudah menghubungi Bejo Ban. Stok dan harga ban kami jawab lewat WhatsApp ya, pilih cabangnya:\n{tautanWa}',
}

export const mergeSosmed = (saved: Partial<Sosmed> | null | undefined): Sosmed => {
  const out = { ...DEFAULT_SOSMED }
  for (const k of CHANNELS) if (typeof saved?.[k] === 'string' && saved[k]!.trim()) out[k] = saved[k]!.slice(0, 1000)
  return out
}
