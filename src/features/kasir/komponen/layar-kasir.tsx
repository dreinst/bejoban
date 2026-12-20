"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { KeadaanGalat, KeadaanKosong, KeadaanMemuat, KepalaHalaman } from "@/features/produk/komponen/keadaan";
import { useSiaranStok, useSinkronUlang } from "@/features/stok/realtime";
import { GalatKlien, panggilApi, pesanGalat } from "@/lib/api-klien";
import { formatRupiah } from "@/lib/rupiah";
import { hitungItemKasir } from "../hitung";
import { hitungDiskonNota, PESAN_DISKON_TIDAK_VALID } from "../diskon";
import { buatKunciTransaksi } from "../kunci-transaksi";
import { BATAS_UMUR_NOTA_HARI, batasInputWaktuSusulan, waktuSusulanValid } from "../waktu-susulan";
import type { DiskonNota, HasilTransaksi, InputTransaksi, ProdukKasir } from "../tipe";

type Cabang = { id: number; nama: string };
type Item = { produk: ProdukKasir; jumlah: number };
const batasJumlah = (p: ProdukKasir) => p.tipe === "jasa" ? 1000 : Math.min(1000, p.stok ?? 0);

function InfoStokCabangLain({ stok, memuat, gagal }: { stok: ProdukKasir["stokCabangLain"]; memuat?: boolean; gagal?: boolean }) {
  if (memuat) return <p className="text-style-body-s text-fg-muted">Memeriksa stok cabang lain…</p>;
  if (gagal) return <p className="text-style-body-s text-fg-muted">Stok cabang lain belum bisa diperiksa.</p>;
  if (stok.length === 0) return <p className="text-style-body-s text-fg-muted">Tidak ada stok tersedia di cabang lain.</p>;
  return (
    <div className="text-style-body-s text-fg-muted">
      <p>Stok cabang lain saat ini</p>
      <ul className="list-disc pl-4 text-fg">
        {stok.map((c) => <li key={c.cabangId}>{c.namaCabang} · {c.jumlah} pcs</li>)}
      </ul>
    </div>
  );
}

export function LayarKasir({ cabang, peran }: { cabang: Cabang[]; peran: "admin" | "owner" }) {
  const [cabangId, setCabangId] = useState(cabang[0]?.id ?? 0);
  const [kata, setKata] = useState("");
  const [cari, setCari] = useState("");
  const [keranjang, setKeranjang] = useState<Item[]>([]);
  const [metodeBayar, setMetodeBayar] = useState<InputTransaksi["metodeBayar"]>("tunai");
  const [jenisDiskon, setJenisDiskon] = useState<"tanpa" | DiskonNota["jenis"]>("tanpa");
  const [nilaiDiskon, setNilaiDiskon] = useState("");
  const [alasanDiskon, setAlasanDiskon] = useState("");
  const [notaSusulan, setNotaSusulan] = useState(false);
  const [sekarang, setSekarang] = useState(() => Date.now());
  const [nomorManual, setNomorManual] = useState("");
  const [waktuNota, setWaktuNota] = useState("");
  const [alasanSusulan, setAlasanSusulan] = useState("");
  const [hasil, setHasil] = useState<HasilTransaksi | null>(null);
  const [hargaDiperbarui, setHargaDiperbarui] = useState(false);
  const kunciKirim = useRef<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const timer = setTimeout(() => setCari(kata.trim()), 300);
    return () => clearTimeout(timer);
  }, [kata]);

  useEffect(() => {
    if (!notaSusulan) return;
    const timer = setInterval(() => setSekarang(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [notaSusulan]);

  const waktuAsli = new Date(`${waktuNota}:00+07:00`);
  const batasWaktu = batasInputWaktuSusulan(sekarang);
  const waktuSah = waktuSusulanValid(waktuAsli, sekarang);
  const galatWaktu = notaSusulan && waktuNota && !waktuSah ? `Waktu nota harus dalam ${BATAS_UMUR_NOTA_HARI} hari terakhir dan tidak boleh di masa depan.` : undefined;
  const pada = notaSusulan && waktuNota && waktuSah ? waktuAsli.toISOString() : undefined;
  const pencarianAktif = cabangId > 0 && (!notaSusulan || Boolean(pada));
  const produk = useQuery({
    queryKey: ["kasir", "produk", cabangId, cari, notaSusulan ? pada ?? "belum-diisi" : null],
    enabled: pencarianAktif,
    queryFn: async () => {
      const param = new URLSearchParams({ cabangId: String(cabangId), q: cari });
      if (pada) param.set("pada", pada);
      return (await panggilApi<ProdukKasir[]>(`/api/v1/kasir/produk?${param}`)).data;
    },
  });
  const produkIdKeranjang = keranjang.map((i) => i.produk.id);
  const jumlahKeranjang = keranjang.map(({ jumlah }) => Number.isInteger(jumlah) && jumlah >= 1 && jumlah <= 1000 ? jumlah : 1);
  const produkKeranjang = useQuery({
    queryKey: ["kasir", "produk", cabangId, "keranjang", produkIdKeranjang, jumlahKeranjang, pada],
    enabled: pencarianAktif && produkIdKeranjang.length > 0,
    queryFn: async () => {
      const param = new URLSearchParams({ cabangId: String(cabangId) });
      if (pada) param.set("pada", pada);
      for (const id of produkIdKeranjang) param.append("produkId", String(id));
      for (const jumlah of jumlahKeranjang) param.append("jumlah", String(jumlah));
      return (await panggilApi<ProdukKasir[]>(`/api/v1/kasir/produk?${param}`)).data;
    },
  });
  const segarkanStok = () => void queryClient.invalidateQueries({ queryKey: ["kasir", "produk", cabangId] });
  useSiaranStok((p) => {
    if (p.cabangId === cabangId || produkIdKeranjang.includes(p.produkId) || produk.data?.some((item) => item.id === p.produkId)) {
      segarkanStok();
    }
  });
  useSinkronUlang(segarkanStok);

  const transaksi = useMutation({
    mutationFn: async (input: InputTransaksi) =>
      (await panggilApi<HasilTransaksi>("/api/v1/kasir/transaksi", { method: "POST", body: input })).data,
    onError: segarkanStok,
    onSuccess: (data) => {
      setHasil(data);
      setKeranjang([]);
      setJenisDiskon("tanpa");
      setNilaiDiskon("");
      setAlasanDiskon("");
      setNotaSusulan(false); setNomorManual(""); setWaktuNota(""); setAlasanSusulan("");
      kunciKirim.current = null;
      void queryClient.invalidateQueries({ queryKey: ["kasir", "produk", cabangId] });
    },
  });

  const pembaruanHarga = useMutation({
    mutationFn: async () => (await produkKeranjang.refetch({ throwOnError: true })).data ?? [],
    onSuccess: (produkTerbaru) => {
      setKeranjang((lama) => lama.map((item) => ({
        ...item,
        produk: produkTerbaru.find((p) => p.id === item.produk.id) ?? item.produk,
      })));
      kunciKirim.current = null;
      transaksi.reset();
      setHargaDiperbarui(true);
    },
  });

  const barisKeranjang = keranjang.map((item) => {
    const terbaru = produkKeranjang.data?.find((p) => p.id === item.produk.id);
    const tidakTersedia = Boolean(produkKeranjang.data && !terbaru);
    const stok = terbaru?.stok ?? item.produk.stok;
    const stokCabangLain = terbaru?.stokCabangLain ?? item.produk.stokCabangLain;
    const kurang = stok !== null && item.jumlah > stok;
    const subtotal = kurang || tidakTersedia ? null : hitungItemKasir(item.produk, item.jumlah);
    const subtotalTerbaru = terbaru && !kurang ? hitungItemKasir(terbaru, item.jumlah) : null;
    const hargaBerubah = subtotalTerbaru !== null && subtotalTerbaru !== subtotal;
    return { ...item, stok, stokCabangLain, kurang, tidakTersedia, subtotal, hargaBerubah };
  });
  const total = barisKeranjang.reduce<bigint | null>((jumlah, item) =>
    jumlah === null || item.subtotal === null ? null : jumlah + BigInt(item.subtotal), BigInt(0));
  const diskon: DiskonNota | undefined = jenisDiskon === "tanpa" ? undefined : { jenis: jenisDiskon, nilai: nilaiDiskon, alasan: alasanDiskon.trim() };
  const ringkasan = total === null ? null : hitungDiskonNota(total.toString(), diskon);
  const perluAlasan = ringkasan !== null && ringkasan.diskon !== "0";
  const galatTransaksi = transaksi.error instanceof GalatKlien ? transaksi.error : null;
  const detailGalat = Object.values(galatTransaksi?.detail ?? {}).join(" ");
  const konflikHarga = galatTransaksi?.status === 409 && Boolean(galatTransaksi.detail?.perkiraanTotal);
  const perluPerbaruiHarga = konflikHarga || barisKeranjang.some((item) => item.hargaBerubah);
  const sedangDiproses = transaksi.isPending || pembaruanHarga.isPending;
  const siap = keranjang.length > 0 && keranjang.length <= 20 &&
    keranjang.every((item) => Number.isInteger(item.jumlah) && item.jumlah >= 1 && item.jumlah <= 1000) &&
    total !== null && total <= BigInt("999999999999") && ringkasan !== null &&
    (!perluAlasan || alasanDiskon.trim().length > 0) &&
    (!notaSusulan || (Boolean(pada) && nomorManual.trim().length > 0 && alasanSusulan.trim().length >= 3)) &&
    !sedangDiproses && !perluPerbaruiHarga;

  function resetPermintaan() {
    setHasil(null);
    kunciKirim.current = null;
    transaksi.reset();
    pembaruanHarga.reset();
    setHargaDiperbarui(false);
  }

  function ubahKeranjang(fn: (lama: Item[]) => Item[]) {
    setKeranjang(fn);
    resetPermintaan();
  }

  function tambah(p: ProdukKasir) {
    ubahKeranjang((lama) => {
      const ada = lama.find((item) => item.produk.id === p.id);
      if (ada) return lama.map((item) => item.produk.id === p.id && item.jumlah < batasJumlah(p) ? { ...item, jumlah: item.jumlah + 1 } : item);
      if (lama.length >= 20 || batasJumlah(p) < 1) return lama;
      return [...lama, { produk: p, jumlah: 1 }];
    });
  }

  function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!siap) return;
    setHargaDiperbarui(false);
    kunciKirim.current ??= buatKunciTransaksi();
    transaksi.mutate({
      cabangId,
      metodeBayar,
      perkiraanTotal: ringkasan!.total,
      ...(diskon ? { diskon } : {}),
      ...(notaSusulan ? { susulan: { nomorManual: nomorManual.trim().toUpperCase(), waktuTransaksi: pada!, alasan: alasanSusulan.trim() } } : {}),
      idempotencyKey: kunciKirim.current,
      baris: keranjang.map((item) => ({ produkId: item.produk.id, jumlah: item.jumlah })),
    });
  }

  return (
    <main className="flex flex-col gap-6 p-4 md:p-8">
      <KepalaHalaman judul="Kasir" keterangan="Catat penjualan barang dengan harga batch FIFO dan jasa dalam satu nota." aksi={<Link href="/kasir/transaksi" className={buttonVariants({ variant: "outline" })}>Riwayat transaksi</Link>} />
      {hasil ? (
        <div role="status" className="rounded-lg border border-border-default bg-surface p-4">
          <p className="text-style-body-m font-semibold text-fg">Transaksi berhasil disimpan</p>
          <p className="text-style-body-m text-fg">Nota {hasil.nomor} · {hasil.jumlahBarang} barang · {hasil.jumlahJasa} jasa · {formatRupiah(hasil.total)}</p>
          <Link href={`/kasir/transaksi/${hasil.id}`} className={buttonVariants({ variant: "link" })}>Lihat nota</Link>
        </div>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
        <section aria-labelledby="judul-produk" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-60 flex-1">
              <Input type="search" label="Cari produk" placeholder="Kode, nama, merek, ukuran, atau barcode" maxLength={80} value={kata} onChange={(e) => setKata(e.target.value)} />
            </div>
            {peran === "owner" ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="cabang-kasir" className="text-style-label-kolom text-fg-label">Cabang</label>
                <NativeSelect id="cabang-kasir" value={String(cabangId)} disabled={sedangDiproses} onChange={(e) => {
                  setCabangId(Number(e.target.value));
                  ubahKeranjang(() => []);
                }} className="w-48">
                  {cabang.map((c) => <NativeSelectOption key={c.id} value={String(c.id)}>{c.nama}</NativeSelectOption>)}
                </NativeSelect>
              </div>
            ) : null}
          </div>
          <h2 id="judul-produk" className="text-style-h3 text-fg">Barang dan jasa di {cabang.find((c) => c.id === cabangId)?.nama ?? "cabang"}</h2>
          {notaSusulan && !pada ? <KeadaanKosong judul="Isi waktu nota terlebih dahulu" keterangan="Masukkan waktu penjualan asli pada form nota susulan sebelum memilih produk." /> : null}
          {pencarianAktif && produk.isPending ? <KeadaanMemuat teks="Memuat produk kasir..." /> : null}
          {produk.isError ? <KeadaanGalat pesan={pesanGalat(produk.error)} ulangi={() => void produk.refetch()} /> : null}
          {produk.data?.length === 0 ? <KeadaanKosong judul="Produk tidak ditemukan" keterangan="Coba kata kunci lain atau periksa stok cabang ini." /> : null}
          {produk.data && produk.data.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {produk.data.map((p) => {
                const dipilih = keranjang.find((item) => item.produk.id === p.id);
                const jumlah = dipilih?.jumlah ?? 0;
                return (
                  <article key={p.id} className="flex flex-col justify-between gap-4 rounded-lg border border-border-default bg-surface p-4 shadow-sm">
                    <div className="min-w-0">
                      <p className="text-style-caption text-fg-muted">{p.kode} · {p.tipe === "jasa" ? "Jasa" : `Stok ${p.stok} pcs`}</p>
                      <h3 className="text-style-body-m font-semibold text-fg">{p.nama}</h3>
                      <p className="text-style-body-s text-fg-muted">{[p.merek, p.ukuran].filter(Boolean).join(" · ")}</p>
                      {p.stok !== 0 ? <p className="mt-2 text-style-body-m text-fg">{p.tipe === "jasa" ? (p.hargaJasa ? formatRupiah(p.hargaJasa) : "Harga belum tersedia") : (p.batch[0] ? `Mulai ${formatRupiah(p.batch[0].harga)}` : "Harga belum tersedia")}</p> : null}
                      {p.stok === 0 ? <div className="mt-2"><InfoStokCabangLain stok={p.stokCabangLain} /></div> : null}
                    </div>
                    <Button type="button" variant="outline" disabled={jumlah >= batasJumlah(p) || hitungItemKasir(p, 1) === null || sedangDiproses || (keranjang.length >= 20 && !dipilih)} onClick={() => tambah(p)}>
                      Tambah ke keranjang
                    </Button>
                  </article>
                );
              })}
            </div>
          ) : null}
          {produk.data?.length === 40 ? <p className="text-style-body-s text-fg-muted">Menampilkan 40 produk pertama. Gunakan pencarian untuk produk lainnya.</p> : null}
        </section>

        <form onSubmit={simpan} className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 shadow-sm xl:sticky xl:top-6" aria-label="Keranjang transaksi">
          <h2 className="text-style-h3 text-fg">Keranjang</h2>
          <label className="flex items-center gap-2 text-style-body-m text-fg">
            <input type="checkbox" checked={notaSusulan} disabled={sedangDiproses} onChange={(e) => { setSekarang(Date.now()); setNotaSusulan(e.target.checked); ubahKeranjang(() => []); }} className="size-4 accent-orange-500" />
            Catat nota manual / susulan
          </label>
          {notaSusulan ? <fieldset className="flex flex-col gap-3 rounded-lg border border-border-default p-3">
            <legend className="px-1 text-style-body-m font-semibold text-fg">Data nota asli</legend>
            <p className="text-style-body-s text-fg-muted">Untuk penjualan yang belum tercatat. Stok dikurangi saat disimpan, dari sisa batch yang sudah masuk pada waktu nota. Mengubah waktu mengosongkan keranjang.</p>
            <Input label="Nomor nota manual" value={nomorManual} maxLength={40} required disabled={sedangDiproses} bantuan="Nomor unik per cabang; gunakan nomor pada nota asli." onChange={(e) => { setNomorManual(e.target.value); resetPermintaan(); }} />
            <Input type="datetime-local" label="Waktu penjualan asli (WIB)" value={waktuNota} min={batasWaktu.min} max={batasWaktu.max} bantuan={`Maksimal ${BATAS_UMUR_NOTA_HARI} hari ke belakang dari waktu pencatatan.`} galat={galatWaktu} required disabled={sedangDiproses} onChange={(e) => { setWaktuNota(e.target.value); ubahKeranjang(() => []); }} />
            <Input label="Alasan pencatatan susulan" value={alasanSusulan} minLength={3} maxLength={100} required disabled={sedangDiproses} onChange={(e) => { setAlasanSusulan(e.target.value); resetPermintaan(); }} />
            <p className="text-style-body-s text-fg-muted">Harga memakai nilai batch/jasa saat pencatatan. Cocokkan dengan nota asli; jika berbeda, rekonsiliasikan dengan owner sebelum menyimpan.</p>
          </fieldset> : null}
          {keranjang.length === 0 ? <p className="text-style-body-m text-fg-muted">Pilih produk untuk memulai transaksi.</p> : null}
          {barisKeranjang.map((item) => {
            const galatJumlah = item.tidakTersedia
              ? "Item sudah tidak tersedia."
              : item.kurang ? `Stok cabang ini hanya ${item.stok} pcs.` : item.subtotal === null ? "Periksa jumlah dan harga" : undefined;
            return (
              <div key={item.produk.id} className="flex flex-col gap-2 border-b border-border-default pb-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-style-body-m font-semibold text-fg">{item.produk.nama}</p>
                    <p className="text-style-caption text-fg-muted">{item.produk.kode} · {item.stok === null ? "Jasa" : `Tersedia ${item.stok} pcs`}</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" disabled={sedangDiproses} onClick={() => ubahKeranjang((lama) => lama.filter((x) => x.produk.id !== item.produk.id))}>Hapus</Button>
                </div>
                <div className="flex items-end justify-between gap-3">
                  <div className="w-28">
                    <Input type="number" label={item.produk.tipe === "jasa" ? "Jumlah jasa" : "Jumlah (pcs)"} min={1} max={Math.min(1000, item.stok ?? 1000)} step={1} value={item.jumlah} disabled={sedangDiproses} galat={galatJumlah} onChange={(e) => ubahKeranjang((lama) => lama.map((x) => x.produk.id === item.produk.id ? { ...x, jumlah: Number(e.target.value) } : x))} />
                  </div>
                  <span className="text-style-body-m font-semibold text-fg">{item.subtotal === null ? "—" : formatRupiah(item.subtotal)}</span>
                </div>
                {item.kurang ? <InfoStokCabangLain stok={item.stokCabangLain} memuat={produkKeranjang.isPending} gagal={produkKeranjang.isError && !produkKeranjang.data} /> : null}
              </div>
            );
          })}
          <div className="flex flex-col gap-1">
            <label htmlFor="jenis-diskon-kasir" className="text-style-label-kolom text-fg-label">Diskon per nota</label>
            <NativeSelect id="jenis-diskon-kasir" value={jenisDiskon} disabled={sedangDiproses} onChange={(e) => {
              setJenisDiskon(e.target.value as typeof jenisDiskon); setNilaiDiskon(""); resetPermintaan();
            }} className="w-full">
              <NativeSelectOption value="tanpa">Tanpa diskon</NativeSelectOption>
              <NativeSelectOption value="persen">Persentase (%)</NativeSelectOption>
              <NativeSelectOption value="nominal">Nominal rupiah (Rp)</NativeSelectOption>
            </NativeSelect>
          </div>
          {jenisDiskon !== "tanpa" ? <>
            <Input label={jenisDiskon === "persen" ? "Persentase diskon (%)" : "Nominal diskon (Rp)"} inputMode={jenisDiskon === "persen" ? "decimal" : "numeric"}
              value={nilaiDiskon} maxLength={jenisDiskon === "persen" ? 6 : 12} disabled={sedangDiproses} required
              bantuan={jenisDiskon === "persen" ? "Di bawah 100%, maksimal dua angka desimal." : "Masukkan rupiah tanpa titik atau koma."}
              galat={nilaiDiskon !== "" && total !== null && ringkasan === null ? PESAN_DISKON_TIDAK_VALID : undefined}
              onChange={(e) => { setNilaiDiskon(e.target.value.replace(",", ".")); resetPermintaan(); }} />
            <Input label="Alasan diskon" value={alasanDiskon} maxLength={100} required={perluAlasan} disabled={sedangDiproses}
              onChange={(e) => { setAlasanDiskon(e.target.value); resetPermintaan(); }} />
            <p className="text-style-body-s text-fg-muted">Diskon berlaku pada nota ini dan dicatat untuk ditinjau owner.</p>
          </> : null}
          <dl className="flex flex-col gap-2 text-style-body-m text-fg" aria-live="polite">
            <div className="flex justify-between gap-2"><dt>Subtotal</dt><dd>{total === null ? "—" : formatRupiah(total.toString())}</dd></div>
            <div className="flex justify-between gap-2"><dt>Diskon</dt><dd>{ringkasan === null ? "—" : formatRupiah(ringkasan.diskon)}</dd></div>
            <div className="flex justify-between gap-2 font-semibold"><dt>Perkiraan total</dt><dd>{ringkasan === null ? "—" : formatRupiah(ringkasan.total)}</dd></div>
          </dl>
          <p className="text-style-body-s text-fg-muted">Harga akhir dihitung ulang saat transaksi disimpan sesuai batch yang masih tersedia.</p>
          <div className="flex flex-col gap-1">
            <label htmlFor="metode-bayar-kasir" className="text-style-label-kolom text-fg-label">Metode bayar</label>
            <NativeSelect id="metode-bayar-kasir" value={metodeBayar} disabled={sedangDiproses} onChange={(e) => { setMetodeBayar(e.target.value as InputTransaksi["metodeBayar"]); resetPermintaan(); }} className="w-full">
              <NativeSelectOption value="tunai">Tunai</NativeSelectOption>
              <NativeSelectOption value="qris">QRIS</NativeSelectOption>
              <NativeSelectOption value="debit">Debit</NativeSelectOption>
            </NativeSelect>
          </div>
          {transaksi.isError && !konflikHarga ? <p role="alert" className="text-style-body-s text-fg-danger">{detailGalat || pesanGalat(transaksi.error)}</p> : null}
          {perluPerbaruiHarga ? (
            <div className="flex flex-col gap-2">
              <p role="alert" className="text-style-body-s text-fg-danger">Harga atau stok berubah. Perbarui harga keranjang sebelum melanjutkan.</p>
              <Button type="button" variant="outline" memuat={pembaruanHarga.isPending} disabled={sedangDiproses} onClick={() => pembaruanHarga.mutate()}>Perbarui harga</Button>
              {pembaruanHarga.isError ? <p role="alert" className="text-style-body-s text-fg-danger">{pesanGalat(pembaruanHarga.error)}</p> : null}
            </div>
          ) : hargaDiperbarui ? <p role="status" className="text-style-body-s text-fg-muted">Harga sudah diperbarui. Periksa total sebelum menyelesaikan transaksi.</p> : null}
          <Button type="submit" size="lg" disabled={!siap} memuat={transaksi.isPending}>Selesaikan transaksi</Button>
        </form>
      </div>
    </main>
  );
}
