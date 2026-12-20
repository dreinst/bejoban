"""Penjelasan rekomendasi restock dengan AI generatif (Gemini API).

Alur:
1. Model Poisson musiman menghitung prediksi dan restock seperti biasa. Angkanya tidak berubah.
2. Fakta tiap rekomendasi (angka dan tanggal yang sudah jadi) dikirim ke Gemini berkelompok, memakai
   prompt terstruktur: aturan di SISTEM, contoh few-shot di CONTOH, dan skema JSON untuk jawabannya.
3. Setiap kalimat dari Gemini diperiksa oleh `periksa`: panjang, tidak memuat angka di luar fakta,
   dan menyebut isi wajib (jumlah pesan dan tenggat, atau bahwa belum perlu pesan).
4. Kalau Gemini tidak diatur, lambat, kuotanya habis, galat, atau kalimatnya tidak lolos pemeriksaan,
   rekomendasi itu tetap memakai penjelasan templat dari restock.py, dan alasannya ditulis di `peringatan`.

Yang dikirim ke Gemini hanya angka dan tanggal, tanpa kode produk, merek, harga, atau data pelanggan,
karena data di tier gratis Gemini API dipakai Google untuk memperbaiki produknya.
"""
import hashlib
import json
import logging
import os
import re
import threading
import time
from collections import Counter, OrderedDict
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from dataclasses import dataclass, field
from datetime import date
from typing import Protocol

from .model import BULAN_RAMAI
from .restock import kalimat_laku, tanggal_pendek

log = logging.getLogger("asah_ai.generatif")

VERSI_PROMPT = "penjelasan-v2"
MODEL_BAWAAN = "gemini-3.1-flash-lite"   # punya tier gratis; bisa diganti lewat env GEMINI_MODEL
PANJANG_MIN, PANJANG_MAKS = 20, 300      # batas atas dari kontrak (penjelasan <= 300 karakter)
BATAS_DETIK_BAWAAN = 45.0                # back-end menunggu 120 detik untuk seluruh POST /v1/prediksi
UKURAN_KELOMPOK_BAWAAN = 120               # 666 rekomendasi = 6 panggilan, jauh di bawah batas per menit tier gratis
PARALEL_BAWAAN = 6
SISA_MIN_UNTUK_ULANG = 10.0              # detik; kelompok yang galat diulang sekali kalau waktunya masih cukup
CACHE_MAKS = 5000

SISTEM = """Kamu menulis penjelasan rekomendasi restock untuk pemilik toko ban Bejo Ban.

Masukan berupa daftar JSON. Setiap butir berisi fakta yang sudah dihitung oleh model prediksi:
- id: nomor butir.
- laku: perkiraan penjualan per minggu, sudah dalam kalimat.
- stok: stok sekarang dalam pcs.
- perkiraan_habis: tanggal stok diperkirakan habis, atau null kalau stok masih cukup lama.
- saran_jumlah: jumlah yang disarankan untuk dipesan dalam pcs. 0 berarti belum perlu pesan.
- pesan_paling_lambat: "hari ini", tanggal terakhir memesan, atau null kalau belum perlu pesan.
- lead_time_hari: lama kiriman datang dalam hari.
- musim: musim saat ini menurut model.
- riwayat_minggu: hanya ada kalau riwayat penjualan masih pendek.

Aturan menulis:
1. Bahasa Indonesia sehari-hari yang sopan dan jelas, 1 sampai 2 kalimat, paling panjang 220 karakter.
   Selalu sebut laku dan stok, juga saat belum perlu pesan. Jangan hanya menulis "Belum perlu pesan."
2. Pakai hanya angka dan tanggal yang ada di fakta, tulis persis seperti di fakta. Jangan menghitung,
   membulatkan, atau menambah angka baru. Salin laku apa adanya: "1 pcs tiap 3 minggu" jangan diubah
   menjadi desimal seperti 0,3 pcs per minggu.
3. Kalau saran_jumlah lebih dari 0, sebut jumlahnya dan pesan_paling_lambat.
4. Kalau saran_jumlah 0, katakan belum perlu pesan.
5. Boleh menyebut musim hujan sebagai alasan penjualan lebih ramai kalau musim berisi musim hujan.
6. Kalau ada riwayat_minggu, sebut bahwa riwayatnya masih pendek sehingga angkanya masih kasar, termasuk saat
   stok kosong.
7. Jangan menyebut merek, harga, atau nama orang. Jangan memakai format markdown.

Jawab dengan JSON {"hasil": [{"id": ..., "penjelasan": "..."}]} berisi tepat satu butir untuk setiap id."""

# Contoh few-shot. Setiap jawaban contoh harus lolos `periksa` (dites di tests/test_generatif.py).
CONTOH = [
    ([
        {"id": 0, "laku": "sekitar 3 pcs per minggu", "stok": 2, "perkiraan_habis": "17 Des", "saran_jumlah": 6,
         "pesan_paling_lambat": "hari ini", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"},
        {"id": 1, "laku": "jarang, sekitar 1 pcs tiap 9 minggu", "stok": 3, "perkiraan_habis": None, "saran_jumlah": 0,
         "pesan_paling_lambat": None, "lead_time_hari": 5, "musim": "musim biasa"},
        {"id": 2, "laku": "hampir tidak pernah laku", "stok": 0, "perkiraan_habis": None, "saran_jumlah": 0,
         "pesan_paling_lambat": None, "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"},
    ], [
        {"id": 0, "penjelasan": "Musim hujan membuat ban ini laku sekitar 3 pcs per minggu, sedangkan stok tinggal 2 dan "
                                "diperkirakan habis 17 Des. Pesan 6 pcs hari ini karena kiriman butuh 5 hari."},
        {"id": 1, "penjelasan": "Ban ini jarang laku, sekitar 1 pcs tiap 9 minggu, dan stok 3 pcs masih cukup lama. "
                                "Belum perlu pesan."},
        {"id": 2, "penjelasan": "Stok sedang kosong, tetapi ban ini hampir tidak pernah laku, jadi belum perlu pesan."},
    ]),
    ([
        {"id": 0, "laku": "sekitar 1,4 pcs per minggu", "stok": 4, "perkiraan_habis": "8 Jan", "saran_jumlah": 3,
         "pesan_paling_lambat": "29 Des", "lead_time_hari": 7, "musim": "musim biasa", "riwayat_minggu": 3},
        {"id": 1, "laku": "jarang, sekitar 1 pcs tiap 4 minggu", "stok": 0, "perkiraan_habis": None, "saran_jumlah": 2,
         "pesan_paling_lambat": "hari ini", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai",
         "riwayat_minggu": 5},
    ], [
        {"id": 0, "penjelasan": "Laku sekitar 1,4 pcs per minggu, jadi stok 4 pcs diperkirakan habis 8 Jan. Pesan 3 pcs "
                                "paling lambat 29 Des. Riwayat baru 3 minggu, jadi angka ini masih kasar."},
        {"id": 1, "penjelasan": "Stok sedang kosong dan ban ini jarang laku, sekitar 1 pcs tiap 4 minggu. Pesan 2 pcs "
                                "hari ini. Riwayat baru 5 minggu, jadi angkanya masih kasar."},
    ]),
]

SKEMA = {
    "type": "object",
    "properties": {"hasil": {"type": "array", "items": {
        "type": "object",
        "properties": {"id": {"type": "integer"}, "penjelasan": {"type": "string"}},
        "required": ["id", "penjelasan"]}}},
    "required": ["hasil"],
}


class KuotaHabis(RuntimeError):
    """Gemini menolak karena batas kuota per menit atau per hari (HTTP 429), atau saldo prabayar habis (402)."""


class Penulis(Protocol):
    model: str

    def tulis(self, fakta: list[dict], batas_detik: float) -> list[dict]:
        """Satu panggilan untuk satu kelompok fakta. Mengembalikan [{"id": ..., "penjelasan": ...}]."""


class PenulisGemini:
    """Pemanggil Gemini API lewat SDK resmi google-genai."""

    def __init__(self, kunci: str, model: str = MODEL_BAWAAN):
        from google import genai
        from google.genai import errors, types

        self.model, self._types, self._errors = model, types, errors
        # Ulang otomatis SDK dimatikan (bawaannya sampai 4 kali dengan jeda hingga 60 detik), karena
        # batas waktu diatur sendiri di `tulis_penjelasan` supaya back-end tidak menunggu lebih dari 120 detik.
        self._klien = genai.Client(api_key=kunci, http_options=types.HttpOptions(
            retry_options=types.HttpRetryOptions(attempts=1)))
        self._contoh = [
            {"role": peran, "parts": [{"text": json.dumps(isi if peran == "user" else {"hasil": isi}, ensure_ascii=False)}]}
            for masukan, keluaran in CONTOH for peran, isi in (("user", masukan), ("model", keluaran))]

    def tulis(self, fakta: list[dict], batas_detik: float) -> list[dict]:
        t = self._types
        isi = [*self._contoh, {"role": "user", "parts": [{"text": json.dumps(fakta, ensure_ascii=False)}]}]
        setelan = t.GenerateContentConfig(
            system_instruction=SISTEM,
            response_mime_type="application/json",
            response_json_schema=SKEMA,
            max_output_tokens=200 + 150 * len(fakta),
            http_options=t.HttpOptions(timeout=max(1000, int(batas_detik * 1000))),
        )
        try:
            jawaban = self._klien.models.generate_content(model=self.model, contents=isi, config=setelan)
        except self._errors.APIError as e:
            if e.code in (402, 429):
                raise KuotaHabis(str(e.status or e.code)) from e
            raise
        return json.loads(jawaban.text or "")["hasil"]


@dataclass
class Generatif:
    """Setelan fitur penjelasan generatif. `penulis=None` berarti selalu memakai templat."""
    penulis: Penulis | None
    batas_detik: float = BATAS_DETIK_BAWAAN
    ukuran_kelompok: int = UKURAN_KELOMPOK_BAWAAN
    paralel: int = PARALEL_BAWAAN
    _cache: "OrderedDict[str, str]" = field(default_factory=OrderedDict, repr=False)
    _kunci_cache: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def ambil(self, kunci: str) -> str | None:
        with self._kunci_cache:
            if kunci in self._cache:
                self._cache.move_to_end(kunci)
                return self._cache[kunci]
        return None

    def simpan(self, kunci: str, teks: str) -> None:
        with self._kunci_cache:
            self._cache[kunci] = teks
            self._cache.move_to_end(kunci)
            while len(self._cache) > CACHE_MAKS:
                self._cache.popitem(last=False)


def _angka_env(nama: str, bawaan: float, bawah: float, atas: float) -> float:
    try:
        nilai = float(os.environ.get(nama, bawaan))
    except ValueError:
        log.warning("Env %s bukan angka, dipakai %s.", nama, bawaan)
        return bawaan
    return min(max(nilai, bawah), atas)


def generatif_dari_env() -> Generatif:
    """GEMINI_API_KEY kosong berarti fitur generatif mati dan semua penjelasan memakai templat."""
    kunci = os.environ.get("GEMINI_API_KEY", "").strip()
    setelan = {
        "batas_detik": _angka_env("GEMINI_BATAS_DETIK", BATAS_DETIK_BAWAAN, 5, 90),
        "ukuran_kelompok": int(_angka_env("GEMINI_UKURAN_KELOMPOK", UKURAN_KELOMPOK_BAWAAN, 1, 200)),
        "paralel": int(_angka_env("GEMINI_PARALEL", PARALEL_BAWAAN, 1, 16)),
    }
    if not kunci:
        log.warning("GEMINI_API_KEY kosong: penjelasan restock memakai templat.")
        return Generatif(None, **setelan)
    model = os.environ.get("GEMINI_MODEL", "").strip() or MODEL_BAWAAN
    log.info("Penjelasan restock memakai Gemini %s (%s).", model, VERSI_PROMPT)
    return Generatif(PenulisGemini(kunci, model), **setelan)


# ---------------------------------------------------------------- fakta dan pemeriksaan

def fakta_rekomendasi(r: dict, laju: float, stok: int, lead: int, hari_ini: date, minggu_riwayat: int,
                      riwayat_pendek: int = 8) -> dict:
    """Fakta satu rekomendasi untuk prompt. Angkanya sama dengan yang dipakai penjelasan templat."""
    pesan = r["saran_jumlah"] > 0
    fakta = {
        "laku": kalimat_laku(laju),
        "stok": int(stok),
        "perkiraan_habis": tanggal_pendek(r["habis"]) if r["habis"] and stok > 0 else None,
        "saran_jumlah": int(r["saran_jumlah"]),
        "pesan_paling_lambat": (("hari ini" if r["saran_tanggal"] <= hari_ini else tanggal_pendek(r["saran_tanggal"]))
                                if pesan else None),
        "lead_time_hari": int(lead),
        "musim": "musim hujan, penjualan biasanya lebih ramai" if hari_ini.month in BULAN_RAMAI else "musim biasa",
    }
    if minggu_riwayat < riwayat_pendek:
        fakta["riwayat_minggu"] = int(minggu_riwayat)
    return fakta


_ANGKA = re.compile(r"\d+(?:[.,]\d+)*")
_RIBUAN = re.compile(r"^\d{1,3}(?:\.\d{3})+$")
_TERLARANG = re.compile(r"https?://|www\.|[*#`_]{1,}|\b(?:the|and|stock|order|please|week|should)\b", re.I)
_BELUM = ("belum perlu", "tidak perlu", "belum usah", "tidak usah", "belum saatnya")
_KASAR = ("kasar", "pendek", "perkiraan awal", "belum akurat")


def _angka(teks: str) -> set[str]:
    """Semua angka dalam teks dengan bentuk seragam: 1.200 menjadi 1200, 0.9 menjadi 0,9, 07 menjadi 7."""
    hasil = set()
    for a in _ANGKA.findall(teks):
        a = a.replace(".", "") if _RIBUAN.match(a) else a.replace(".", ",")
        bulat, _, pecahan = a.partition(",")
        bulat = bulat.lstrip("0") or "0"
        hasil.add(f"{bulat},{pecahan}" if pecahan else bulat)
    return hasil


def periksa(teks: object, fakta: dict) -> str | None:
    """Kalimat yang sudah dirapikan kalau lolos semua aturan, atau None kalau harus memakai templat."""
    if not isinstance(teks, str):
        return None
    teks = " ".join(teks.split()).strip().strip('"').strip()
    if not PANJANG_MIN <= len(teks) <= PANJANG_MAKS or _TERLARANG.search(teks):
        return None
    boleh = _angka(" ".join(str(v) for v in fakta.values() if v is not None))
    angka = _angka(teks)
    if not angka <= boleh:  # ada angka karangan
        return None
    kecil = teks.lower()
    if fakta["saran_jumlah"] > 0:
        tenggat = fakta["pesan_paling_lambat"]
        if str(fakta["saran_jumlah"]) not in angka or tenggat.lower() not in kecil:
            return None
        if any(b in kecil for b in _BELUM):
            return None
    elif not any(b in kecil for b in _BELUM):
        return None
    if "riwayat_minggu" in fakta and not any(k in kecil for k in _KASAR):
        return None
    return teks


def kunci_cache(model: str, fakta: dict) -> str:
    isi = json.dumps({k: v for k, v in fakta.items() if k != "id"}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(f"{VERSI_PROMPT}|{model}|{isi}".encode()).hexdigest()


# ---------------------------------------------------------------- pemanggilan berkelompok

ALASAN = {
    "kuota": "batas kuota Gemini sedang tercapai",
    "waktu": "Gemini terlalu lambat",
    "galat": "Gemini sedang galat",
    "ditolak": "sebagian jawaban Gemini tidak lolos pemeriksaan",
}


def tulis_penjelasan(fakta: list[dict], prioritas: list[int], g: Generatif) -> tuple[dict[int, str], Counter]:
    """Penjelasan generatif per indeks rekomendasi, dan hitungan alasan untuk yang tidak berhasil.

    Kelompok dikirim sesuai `prioritas` (paling mendesak dulu), jadi kalau waktu atau kuota habis,
    rekomendasi yang paling penting sudah mendapat penjelasan generatif.
    """
    hasil: dict[int, str] = {}
    gagal: Counter = Counter()
    if g.penulis is None or not fakta:
        return hasil, gagal
    model = g.penulis.model
    sisa = []
    for i in prioritas:
        teks = g.ambil(kunci_cache(model, fakta[i]))
        if teks is not None:
            hasil[i] = teks
        else:
            sisa.append(i)
    antrean = [(sisa[a:a + g.ukuran_kelompok], 0) for a in range(0, len(sisa), g.ukuran_kelompok)]
    batas = time.monotonic() + g.batas_detik
    berhenti = None  # "kuota" setelah 429: kelompok berikutnya tidak dikirim supaya kuota tidak makin terkuras
    berjalan = {}
    pelaksana = ThreadPoolExecutor(max_workers=g.paralel, thread_name_prefix="gemini")

    def kirim(kelompok, ulang):
        sisa_detik = batas - time.monotonic()
        butir = [{"id": n, **fakta[i]} for n, i in enumerate(kelompok)]
        berjalan[pelaksana.submit(g.penulis.tulis, butir, sisa_detik)] = (kelompok, ulang)

    try:
        while (antrean and not berhenti) or berjalan:
            while antrean and not berhenti and len(berjalan) < g.paralel and batas - time.monotonic() > 1:
                kirim(*antrean.pop(0))
            if not berjalan:
                break
            selesai, _ = wait(berjalan, timeout=max(0.0, batas - time.monotonic()) + 2, return_when=FIRST_COMPLETED)
            if not selesai:  # lewat batas waktu
                for kelompok, _ in berjalan.values():
                    gagal["waktu"] += len(kelompok)
                berjalan.clear()
                break
            for f in selesai:
                kelompok, ulang = berjalan.pop(f)
                try:
                    jawaban = f.result()
                except KuotaHabis:
                    berhenti = "kuota"
                    gagal["kuota"] += len(kelompok)
                    continue
                except Exception as e:  # batas waktu, galat jaringan, 5xx, JSON rusak
                    if isinstance(e, TimeoutError) or "timeout" in type(e).__name__.lower():
                        gagal["waktu"] += len(kelompok)
                        continue
                    log.warning("Panggilan Gemini gagal: %s", type(e).__name__)
                    if not ulang and batas - time.monotonic() > SISA_MIN_UNTUK_ULANG:
                        antrean.append((kelompok, 1))
                    else:
                        gagal["galat"] += len(kelompok)
                    continue
                per_id = {}
                for b in jawaban if isinstance(jawaban, list) else []:
                    if isinstance(b, dict) and isinstance(b.get("id"), int) and 0 <= b["id"] < len(kelompok):
                        per_id.setdefault(b["id"], b.get("penjelasan"))
                for n, i in enumerate(kelompok):
                    teks = periksa(per_id.get(n), fakta[i])
                    if teks is None:
                        gagal["ditolak"] += 1
                    else:
                        hasil[i] = teks
                        g.simpan(kunci_cache(model, fakta[i]), teks)
    finally:
        pelaksana.shutdown(wait=False, cancel_futures=True)
    for kelompok, _ in antrean:
        gagal[berhenti or "waktu"] += len(kelompok)
    return hasil, gagal


def pesan_peringatan(jumlah: int, berhasil: int, gagal: Counter) -> str | None:
    if not gagal:
        return None
    alasan = ", ".join(ALASAN[k] for k, _ in gagal.most_common())
    return (f"Penjelasan AI generatif dipakai untuk {berhasil} dari {jumlah} rekomendasi. "
            f"Sisanya memakai penjelasan templat karena {alasan}.")
