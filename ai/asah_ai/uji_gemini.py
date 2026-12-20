"""Uji penjelasan generatif dengan Gemini sungguhan dan laporkan hasilnya.

    GEMINI_API_KEY=... uv run python -m asah_ai.uji_gemini --permintaan contoh/permintaan_kecil.json

Mencetak waktu, banyak rekomendasi yang mendapat kalimat Gemini, contoh kalimat beserta faktanya, dan kalimat
yang ditolak pemeriksaan. Lalu menjalankan permintaan yang sama sekali lagi untuk menunjukkan cache.
Tidak dipakai layanan; hanya alat uji.
"""
import argparse
import json
import sys
import time
from collections import Counter
from pathlib import Path

from .generatif import generatif_dari_env, periksa
from .layanan import Permintaan, proses


class Pencatat:
    """Membungkus penulis Gemini untuk mencatat setiap fakta dan jawaban mentahnya."""

    def __init__(self, penulis):
        self.penulis, self.model, self.catatan, self.galat = penulis, penulis.model, [], Counter()

    def tulis(self, fakta, batas_detik):
        mulai = time.monotonic()
        try:
            jawaban = self.penulis.tulis(fakta, batas_detik)
        except Exception as e:
            self.galat[type(e).__name__] += 1
            raise
        self.catatan.append((fakta, jawaban, time.monotonic() - mulai))
        return jawaban


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--permintaan", type=Path, default=Path("contoh/permintaan_kecil.json"))
    ap.add_argument("--contoh", type=int, default=8, help="banyak contoh kalimat yang dicetak")
    ap.add_argument("--keluar", type=Path, help="simpan semua fakta dan kalimat ke berkas JSON ini")
    a = ap.parse_args(argv)

    g = generatif_dari_env()
    if g.penulis is None:
        sys.exit("Isi env GEMINI_API_KEY dulu.")
    pencatat = Pencatat(g.penulis)
    g.penulis = pencatat
    p = Permintaan.model_validate_json(a.permintaan.read_bytes())
    versi = "uji"

    templat = proses(p, versi)
    mulai = time.monotonic()
    hasil = proses(p, versi, generatif=g)
    detik = time.monotonic() - mulai
    jumlah = len(hasil["rekomendasi"])
    dari_ai = sum(h["penjelasan"] != t["penjelasan"] for h, t in zip(hasil["rekomendasi"], templat["rekomendasi"]))
    angka_sama = all({k: v for k, v in h.items() if k != "penjelasan"} == {k: v for k, v in t.items() if k != "penjelasan"}
                     for h, t in zip(hasil["rekomendasi"], templat["rekomendasi"]))

    butir = [(f, j) for fakta, jawaban, _ in pencatat.catatan for f in fakta
             for j in [next((b.get("penjelasan") for b in jawaban if isinstance(b, dict) and b.get("id") == f["id"]), None)]]
    ditolak = [(f, j) for f, j in butir if periksa(j, f) is None]
    panjang = sorted(len(j) for f, j in butir if periksa(j, f))

    print(f"Model {g.penulis.model}, {jumlah} rekomendasi, {len(pencatat.catatan)} panggilan berhasil, "
          f"galat {dict(pencatat.galat) or 'tidak ada'}")
    print(f"Waktu POST /v1/prediksi dengan Gemini: {detik:.1f} detik "
          f"(panggilan terlama {max((c[2] for c in pencatat.catatan), default=0):.1f} detik)")
    print(f"Penjelasan dari Gemini: {dari_ai} dari {jumlah} ({100 * dari_ai / max(jumlah, 1):.1f}%)")
    print(f"Kalimat Gemini yang ditolak pemeriksaan: {len(ditolak)} dari {len(butir)}")
    if panjang:
        print(f"Panjang kalimat yang lolos: median {panjang[len(panjang) // 2]}, terpanjang {panjang[-1]} karakter")
    print(f"Angka rekomendasi sama persis dengan mode templat: {'ya' if angka_sama else 'TIDAK'}")
    print(f"Peringatan: {hasil['peringatan']}")

    print("\nContoh kalimat yang lolos:")
    for f, j in [(f, j) for f, j in butir if periksa(j, f)][:a.contoh]:
        print(f"- fakta: {json.dumps({k: v for k, v in f.items() if k != 'id'}, ensure_ascii=False)}\n  kalimat: {j}")
    print("\nContoh kalimat yang ditolak:")
    for f, j in ditolak[:a.contoh]:
        print(f"- fakta: {json.dumps({k: v for k, v in f.items() if k != 'id'}, ensure_ascii=False)}\n  kalimat: {j}")

    sebelum = len(pencatat.catatan)
    mulai = time.monotonic()
    proses(p, versi, generatif=g)
    print(f"\nDijalankan ulang: {time.monotonic() - mulai:.1f} detik, "
          f"{len(pencatat.catatan) - sebelum} panggilan baru ke Gemini (sisanya dari cache)")

    if a.keluar:
        a.keluar.write_text(json.dumps([{"fakta": f, "kalimat": j, "lolos": periksa(j, f) is not None}
                                        for f, j in butir], ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
