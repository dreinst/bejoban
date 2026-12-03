import Link from 'next/link'
import { db } from '@/lib/db'
import { requireOwner } from '@/lib/auth'
import { clearBotLogs, resetUjiBot, testBot } from '../../../fitur-actions'
import { bacaUji } from '@/lib/bot/uji'
import { waktuWib } from '@/lib/format'
import { Badge, Empty, PageBody, PageHeader, Section, SettingsGrid } from '@/components/admin/ui'
import { FormActions, FormGrid, SelectField, TextField } from '@/components/admin/field'
import { ConfirmDialog, SubmitButton } from '@/components/admin/overlay'

// Kotak uji: mencoba jawaban bot tanpa membuat percakapan dan tanpa mengirim apa pun ke WhatsApp.
export default async function UjiChatbot({ searchParams }: PageProps<'/admin/chatbot/uji'>) {
  await requireOwner()
  const logId = Number((await searchParams).log) || 0
  const uji = await bacaUji()
  const [logs, current, branches, alur] = await Promise.all([
    db.botLog.findMany({ where: { source: 'UJI' }, orderBy: { id: 'desc' }, take: 8 }),
    logId ? db.botLog.findUnique({ where: { id: logId } }) : null,
    db.branch.findMany({ orderBy: [{ sort: 'asc' }, { id: 'asc' }], select: { slug: true, name: true } }),
    uji.mulai ? db.botLog.findMany({ where: { source: 'UJI', id: { gte: uji.mulai } }, orderBy: { id: 'asc' }, take: 30 }) : [],
  ])
  const tahap = { jumlah: 'menunggu jumlah', dipilih: 'merek dipilih, menunggu jumlah', merek: 'stok sudah dicek, menunggu pilihan merek' }
  const namaCabang = (slug: string) => branches.find((b) => b.slug === slug)?.name.replace(/\s*\(.*\)/, '') ?? slug
  const [custReply, adminPart] = (current?.reply ?? '').split('\n\n[Ringkasan ke admin')
  const label = 'mb-1 text-xs font-semibold text-neutral-700'
  // Pengirim yang disimulasikan (kolom sender catatan uji): '' pelanggan, 'admin:<slug>', atau 'owner'.
  const namaPengirim = (sender: string) => (sender === 'owner' ? 'Owner' : sender.startsWith('admin:') ? `Admin ${namaCabang(sender.slice(6)).replace(/^Bejo Ban\s*/i, '')}` : '')
  const tahapOngkir = { lokasi: 'menunggu nomor lokasi', tujuan: 'menunggu tujuan', barang: 'menunggu barang' }
  return (
    <PageBody>
      <PageHeader title="Kotak uji" note="Ketik pesan seperti pelanggan untuk melihat balasan bot. Tidak membuat percakapan dan tidak mengirim apa pun ke WhatsApp." />
      <SettingsGrid>
        <Section id="uji" title="Pesan uji" description="Hasilnya tampil di bawah formulir dan tersimpan di riwayat.">
          <form action={testBot}>
            <FormGrid cols={1}>
              <TextField label="Pesan uji" name="q" required maxLength={500} placeholder="mis. Halo kak Bejo Ban Batu, ada ban 185/65 R15?" autoComplete="off" />
              <SelectField label="Kirim sebagai" name="sebagai" defaultValue={uji.sebagai} hint="Admin dan owner memakai nomor di Pengaturan bot. Pesan ongkir dari mereka dijawab dengan estimasi ongkir, pesan lain diperlakukan seperti pelanggan.">
                <option value="">Pelanggan</option>
                {branches.map((b) => <option key={b.slug} value={`admin:${b.slug}`}>Admin {b.name.replace(/\s*\(.*\)/, '')}</option>)}
                <option value="owner">Owner</option>
              </SelectField>
            </FormGrid>
            <details className="mt-4 rounded-lg border border-line px-3 py-2">
              <summary className="adm-sum flex min-h-10 cursor-pointer items-center text-sm font-semibold text-ink max-md:min-h-11">Uji lanjutan</summary>
              <p className="mb-3 mt-1 text-xs text-mute">Untuk mencoba keadaan tertentu. Kalau dibiarkan, bot diuji seperti pelanggan baru dan memakai pengaturan yang sedang berlaku.</p>
              <FormGrid cols={1}>
                <SelectField label="Cabang yang sudah diingat untuk nomor ini" name="known" defaultValue="">
                  <option value="">Belum ada</option>
                  {branches.map((b) => <option key={b.slug} value={b.slug}>{b.name.replace(/\s*\(.*\)/, '')}</option>)}
                </SelectField>
                <TextField label="Pesan asal (opsional)" name="pending" maxLength={500} placeholder="mis. ada ban 225/45 R17?" hint="Isi kalau mengetes jawaban 1 atau 2 untuk pertanyaan cabang." autoComplete="off" />
                <SelectField label="Stok per cabang untuk uji ini" name="perCabang" defaultValue="">
                  <option value="">Ikut pengaturan</option>
                  <option value="on">Nyala</option>
                  <option value="off">Mati</option>
                </SelectField>
              </FormGrid>
            </details>
            <FormActions>
              <SubmitButton pending="Menguji...">Kirim uji</SubmitButton>
            </FormActions>
          </form>
          {current && (
            <div className="mt-5 space-y-2 border-t border-line pt-4 text-sm" aria-live="polite">
              <p className={label}>{current.sender ? `Pesan dari ${namaPengirim(current.sender)}` : 'Pesan'}</p>
              <p className="rounded-lg bg-soft px-3 py-2">{current.input}</p>
              <p className={`${label} flex flex-wrap items-center gap-2`}>
                {current.sender ? `Balasan ke ${namaPengirim(current.sender)}` : 'Balasan ke pelanggan'} {current.handoff && <Badge>Diserahkan ke admin</Badge>}
              </p>
              <pre className="whitespace-pre-wrap rounded-lg border border-line bg-white px-3 py-2 font-sans">{custReply}</pre>
              {adminPart && (
                <>
                  <p className={label}>Ringkasan untuk admin</p>
                  <pre className="whitespace-pre-wrap rounded-lg border border-dashed border-[#cfcfcf] bg-white px-3 py-2 font-sans">{'[Ringkasan ke admin' + adminPart}</pre>
                </>
              )}
              <details className="text-xs text-mute">
                <summary className="adm-sum flex min-h-8 cursor-pointer items-center font-semibold max-md:min-h-11">Kenapa bot menjawab begitu</summary>
                <p className="mt-1 break-words">{current.reason || '-'}</p>
              </details>
            </div>
          )}
        </Section>

        <Section
          id="percakapan"
          title="Percakapan uji"
          description="Pesan uji berikutnya melanjutkan percakapan ini, seperti pelanggan yang membalas di chat yang sama."
          actions={
            alur.length > 0 || uji.topik || uji.awaiting || uji.known || uji.ongkir || uji.sebagai ? (
              <form action={resetUjiBot}>
                <SubmitButton pending="Memulai..." className="adm-btn-line adm-btn-sm">Mulai percakapan baru</SubmitButton>
              </form>
            ) : undefined
          }
        >
          <dl className="mb-4 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[170px_1fr]">
            <dt className="text-mute">Ukuran yang dibahas</dt>
            <dd>{uji.topik ? `${[...new Set(uji.topik.items.map((i) => i.label))].join(', ')} (${tahap[uji.topik.tahap]}${uji.topik.jumlah ? `, ${uji.topik.jumlah} ban` : ''})` : 'Belum ada'}</dd>
            {uji.topik && (
              <>
                <dt className="text-mute">Pilihan yang ditawarkan</dt>
                <dd className="break-words">{uji.topik.items.map((i) => i.merek).join(', ')}</dd>
                <dt className="text-mute">Diingat sampai</dt>
                <dd>{uji.sampai ? waktuWib(new Date(uji.sampai)) : '-'}</dd>
              </>
            )}
            {uji.ongkir && (
              <>
                <dt className="text-mute">Ongkir admin</dt>
                <dd className="break-words">{tahapOngkir[uji.ongkir.tahap]}{uji.ongkir.pesan.tujuan ? `, tujuan ${uji.ongkir.pesan.tujuan}` : ''}</dd>
              </>
            )}
            <dt className="text-mute">Cabang diingat</dt>
            <dd>{uji.known ? namaCabang(uji.known) : 'Belum ada'}{uji.awaiting ? ', bot sedang menanyakan cabang' : ''}</dd>
          </dl>
          {alur.length ? (
            <ol className="space-y-3 text-sm" aria-label="Isi percakapan uji">
              {alur.map((l) => {
                const [balas, keAdmin] = l.reply.split('\n\n[Ringkasan ke admin')
                return (
                  <li key={l.id} className="space-y-1.5">
                    <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-soft px-3 py-2">
                      {l.sender ? <span className="block text-xs font-semibold text-neutral-700">{namaPengirim(l.sender)}: </span> : <span className="sr-only">Pelanggan: </span>}
                      {l.input}
                    </p>
                    <pre className="w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg border border-line bg-white px-3 py-2 font-sans"><span className="sr-only">Bot: </span>{balas}</pre>
                    {keAdmin && <pre className="w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg border border-dashed border-[#cfcfcf] bg-white px-3 py-2 font-sans text-xs">{'[Ringkasan ke admin' + keAdmin}</pre>}
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="text-sm text-mute">Belum ada pesan di percakapan ini. Kirim pesan uji pertama lewat formulir.</p>
          )}
        </Section>

        <Section
          id="riwayat"
          title="Uji terakhir"
          wide
          description="Pilih salah satu untuk melihat balasannya lagi."
          actions={
            logs.length > 0 ? (
              <ConfirmDialog
                trigger="Hapus riwayat uji"
                triggerClassName="adm-btn-line adm-btn-sm"
                title="Hapus riwayat uji?"
                message={
                  <>
                    <p>Semua catatan di Kotak uji dihapus dan tidak bisa dikembalikan.</p>
                    <p className="text-mute">Percakapan pelanggan yang sebenarnya tidak ikut terhapus.</p>
                  </>
                }
                confirm={{ action: clearBotLogs, label: 'Hapus riwayat' }}
              />
            ) : undefined
          }
        >
          {logs.length ? (
            <ul className="divide-y divide-line text-sm">
              {logs.map((l) => (
                <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                  <Link href={`/admin/chatbot/uji?log=${l.id}`} className={`min-w-0 break-words underline ${l.id === logId ? 'font-bold' : ''}`}>{l.input}</Link>
                  <span className="text-xs text-mute">{waktuWib(l.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Belum ada uji">Kirim pesan uji pertama lewat formulir.</Empty>
          )}
        </Section>
      </SettingsGrid>
    </PageBody>
  )
}
