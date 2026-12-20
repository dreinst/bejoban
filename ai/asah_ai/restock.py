"""Rekomendasi restock dan penjelasannya."""
from datetime import date, timedelta
from math import ceil

import numpy as np

from .peramalan import kuantil

TINGKAT_LAYANAN = 0.95  # peluang stok cukup, untuk menentukan jumlah pesan
TINGKAT_TENGGAT = 0.80  # lebih longgar, untuk menentukan tenggat. Dengan 0,95 hampir semua barang jadi mendesak
JEDA_HITUNG = 7         # hari antar-perhitungan (job mingguan)
BULAN = "Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des".split()


def minggu_dibutuhkan(horizon, lead_maks):
    """Minggu prediksi yang harus dihitung supaya lead time terpanjang tetap tertutup."""
    return max(horizon, ceil((lead_maks + JEDA_HITUNG + 6) / 7))


def hitung_restock(prediksi, phi, stok, batas_minimum, lead, mulai: date, hari_ini: date):
    """Satu hasil per deret.

    target   = stok yang cukup (95%) selama lead time + satu minggu sampai perhitungan berikutnya
    saran    = kebutuhan selama lead time + safety stock - stok, dengan safety stock = target - kebutuhan
    tanggal  = hari terakhir memesan supaya stok masih cukup (80%) sampai kiriman datang
    """
    harian = np.repeat(prediksi / 7, 7, axis=1)[:, (hari_ini - mulai).days:]
    kumulatif = np.concatenate([np.zeros((len(prediksi), 1)), np.cumsum(harian, axis=1)], axis=1)
    # Tanpa batas minimum, barang yang sangat jarang laku boleh kosong tanpa dianggap mendesak.
    batas = batas_minimum[:, None]
    minimum = np.where(batas > 0, np.ceil(kumulatif - 1e-9) + batas, 0)
    layanan_per_hari = kuantil(TINGKAT_LAYANAN, kumulatif, phi)
    target_per_hari = np.maximum(layanan_per_hari, minimum)
    tenggat_per_hari = np.maximum(kuantil(TINGKAT_TENGGAT, kumulatif, phi), minimum)

    hasil = []
    for i, (s, l) in enumerate(zip(stok, lead)):
        target = int(target_per_hari[i, l + JEDA_HITUNG])
        saran = max(0, target - int(s))
        kebutuhan = min(ceil(kumulatif[i, l] - 1e-9), target)
        cukup = int((tenggat_per_hari[i, l:] <= s).sum())  # deretnya tidak pernah turun
        # Hari terakhir stok masih cukup, sama dengan perkiraanHabis di aplikasi: hari_ini + floor(stok / laju harian).
        lewat = np.flatnonzero(kumulatif[i] > s + 1e-9)
        hasil.append({
            "prediksi_kebutuhan": kebutuhan,
            "safety_stock": target - kebutuhan,
            "saran_jumlah": saran,
            # Saran ditentukan batas minimum, bukan perkiraan penjualan. Wajib disebut di penjelasan supaya
            # "hampir tidak pernah laku ... pesan 1 pcs" tidak terlihat bertentangan.
            "karena_minimum": bool(saran > 0 and minimum[i, l + JEDA_HITUNG] > layanan_per_hari[i, l + JEDA_HITUNG]),
            "batas_minimum": int(batas_minimum[i]),
            "saran_tanggal": hari_ini + timedelta(days=max(0, cukup - 1)),
            "habis": hari_ini if s <= 0 else hari_ini + timedelta(days=int(lewat[0]) - 1) if len(lewat) else None,
        })
    return hasil


def tanggal_pendek(t: date) -> str:
    return f"{t.day} {BULAN[t.month - 1]}"


def _desimal(x: float) -> str:
    return f"{x:.1f}".replace(".", ",").removesuffix(",0")


def kalimat_laku(laju: float) -> str:
    """Laju jual dalam kata-kata. Dipakai templat dan fakta untuk penjelasan generatif.

    Di bawah 0,5 pcs per minggu ditulis "1 pcs tiap N minggu" dengan N >= 2, supaya tidak muncul "tiap 1 minggu".
    """
    if laju >= 0.5:
        return f"sekitar {_desimal(laju)} pcs per minggu"
    if laju >= 0.02:
        return f"jarang, sekitar 1 pcs tiap {round(1 / laju)} minggu"
    return "hampir tidak pernah laku"


def sebut_minimum(r: dict, stok: int) -> bool:
    """Batas aktif juga penting saat stok sudah mencapainya dan prediksi menentukan jumlah pesan."""
    batas = r.get("batas_minimum", 0)
    return bool(r.get("karena_minimum") or (batas > 0 and stok <= batas))


def jelaskan(r, laju, stok, lead, hari_ini: date, minggu_riwayat: int) -> str:
    """Penjelasan templat. Dipakai kalau penjelasan generatif tidak tersedia (lihat generatif.py)."""
    if laju >= 0.5:
        laku = f"Diperkirakan laku {kalimat_laku(laju)}."
    elif laju >= 0.02:
        laku = f"Jarang laku, {kalimat_laku(laju).removeprefix('jarang, ')}."
    else:
        laku = "Hampir tidak pernah laku."
    minimum = sebut_minimum(r, stok)
    if stok == 0:
        sisa = "Stok kosong."
    elif r["habis"]:
        sisa = f"Stok {stok} pcs diperkirakan habis sekitar {tanggal_pendek(r['habis'])}."
    elif minimum:
        sisa = f"Stok {stok} pcs."
    else:
        sisa = f"Stok {stok} pcs cukup untuk beberapa bulan."
    if r["saran_jumlah"] == 0:
        if minimum:
            sisa = f"Stok {stok} pcs tepat di batas minimum {r['batas_minimum']} pcs."
        saran = "Belum perlu pesan."
    else:
        kapan = "hari ini" if r["saran_tanggal"] <= hari_ini else f"paling lambat {tanggal_pendek(r['saran_tanggal'])}"
        if minimum:
            saran = f"Pesan {r['saran_jumlah']} pcs {kapan} untuk menjaga batas minimum {r['batas_minimum']} pcs."
        else:
            saran = f"Pesan {r['saran_jumlah']} pcs {kapan}, karena kiriman butuh sekitar {lead} hari."
    baru = f" Riwayat baru {minggu_riwayat} minggu, jadi angka ini masih kasar." if minggu_riwayat < 8 else ""
    return f"{laku} {sisa} {saran}{baru}"[:300]
