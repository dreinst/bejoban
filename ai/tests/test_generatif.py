"""Penjelasan restock generatif: prompt, pemeriksaan kalimat, cadangan templat, dan batas waktu."""
import json
import threading
import time
from datetime import date

import pytest
from fastapi.testclient import TestClient

from asah_ai import generatif as gen
from asah_ai.api import buat_app
from asah_ai.generatif import (CONTOH, SISTEM, Generatif, KuotaHabis, fakta_rekomendasi, generatif_dari_env,
                               isi_penanda, periksa, pesan_peringatan, terima, tulis_penjelasan)
from asah_ai.layanan import Permintaan, proses
from test_layanan import INFO, KUNCI, SENIN_0200_WIB, VERSI, permintaan

PESAN = {"laku": "sekitar 2,5 pcs per minggu", "stok": 1, "perkiraan_habis": "16 Des", "saran_jumlah": 4,
         "pesan_paling_lambat": "15 Des", "lead_time_hari": 5, "musim": "musim biasa"}
BELUM = {"laku": "jarang, sekitar 1 pcs tiap 7 minggu", "stok": 6, "perkiraan_habis": None, "saran_jumlah": 0,
         "pesan_paling_lambat": None, "lead_time_hari": 5, "musim": "musim biasa"}


def kalimat_benar(f: dict) -> str:
    """Kalimat yang memenuhi semua aturan untuk fakta f, seperti jawaban Gemini yang baik (memakai penanda)."""
    kasar = " Riwayat masih pendek, jadi angkanya masih kasar." if "riwayat_minggu" in f else ""
    if f["saran_jumlah"]:
        kapan = "{tenggat}" if f["pesan_paling_lambat"] == "hari ini" else "paling lambat {tenggat}"
        return f"Laku {f['laku']} dan stok tinggal {{stok}} pcs. Pesan {{saran}} pcs {kapan}.{kasar}"
    return f"Laku {f['laku']} dan stok {{stok}} pcs masih cukup. Belum perlu pesan.{kasar}"


class Palsu:
    """Pengganti Gemini. `cara(butir)` menentukan jawabannya; semua panggilan dicatat."""
    model = "palsu"

    def __init__(self, cara=None, jeda=0.0):
        self.cara = cara or (lambda butir: [{"id": b["id"], "penjelasan": kalimat_benar(b)} for b in butir])
        self.jeda, self.panggilan, self._kunci = jeda, [], threading.Lock()

    def tulis(self, fakta, batas_detik):
        with self._kunci:
            self.panggilan.append((json.loads(json.dumps(fakta)), batas_detik))
        if self.jeda:
            time.sleep(min(self.jeda, batas_detik))
            if self.jeda > batas_detik:
                raise TimeoutError("batas waktu")
        return self.cara(fakta)


def g(penulis, **ubah):
    return Generatif(penulis, **({"batas_detik": 10, "ukuran_kelompok": 3, "paralel": 2} | ubah))


# ---------------------------------------------------------------- prompt dan pemeriksaan

def test_contoh_few_shot_lolos_pemeriksaan_dan_mencakup_semua_jenis():
    jenis = set()
    for masukan, keluaran in CONTOH:
        assert [b["id"] for b in masukan] == [b["id"] for b in keluaran]
        for f, k in zip(masukan, keluaran):
            assert terima(k["penjelasan"], f) == isi_penanda(k["penjelasan"], f) is not None
            jenis.add("pesan hari ini" if f["pesan_paling_lambat"] == "hari ini" else
                      "pesan nanti" if f["saran_jumlah"] else "belum perlu")
            jenis |= {"riwayat pendek"} if "riwayat_minggu" in f else set()
            jenis |= {"musim hujan"} if "hujan" in f["musim"] else set()
            jenis |= {"batas minimum"} if "batas_minimum" in f else set()
    assert jenis == {"pesan hari ini", "pesan nanti", "belum perlu", "riwayat pendek", "musim hujan", "batas minimum"}


def test_prompt_sistem_menyebut_semua_fakta_dan_aturan_utama():
    for kunci in ("laku", "stok", "perkiraan_habis", "saran_jumlah", "pesan_paling_lambat", "lead_time_hari",
                  "musim", "riwayat_minggu", "batas_minimum"):
        assert f"- {kunci}:" in SISTEM
    assert "Jangan menghitung" in SISTEM and "Bahasa Indonesia" in SISTEM and '"hasil"' in SISTEM


@pytest.mark.parametrize("teks, fakta", [
    ("Laku sekitar 2,5 pcs per minggu, stok tinggal 1 pcs dan habis 16 Des. Pesan 4 pcs paling lambat 15 Des.", PESAN),
    ("Laku sekitar 2.5 pcs per minggu. Pesan 4 pcs paling lambat 15 Desember karena kiriman 5 hari.", PESAN),
    ("  Ban ini jarang laku, sekitar 1 pcs tiap 7 minggu. Stok 6 pcs masih cukup, belum perlu pesan.  ", BELUM),
    ("Stok 1.200 pcs masih cukup untuk beberapa bulan, jadi tidak perlu pesan dulu.", BELUM | {"stok": 1200}),
])
def test_periksa_menerima_kalimat_yang_benar(teks, fakta):
    assert periksa(teks, fakta) == " ".join(teks.split())


@pytest.mark.parametrize("teks, fakta, sebab", [
    ("Laku sekitar 2,5 pcs per minggu. Pesan 4 pcs paling lambat 15 Des, cukup 3 minggu.", PESAN, "angka karangan"),
    ("Laku sekitar 2,5 pcs per minggu. Pesan 4 pcs paling lambat 15 Des 2026.", PESAN, "tahun karangan"),
    ("Laku sekitar 3 pcs per minggu. Pesan 4 pcs paling lambat 15 Des.", PESAN, "angka dibulatkan"),
    ("Stok tinggal 1 pcs, sebaiknya segera pesan paling lambat 15 Des.", PESAN, "jumlah pesan tidak disebut"),
    ("Stok tinggal 1 pcs dan laku sekitar 2,5 pcs per minggu. Pesan 4 pcs segera.", PESAN, "tenggat tidak disebut"),
    ("Pesan 4 pcs paling lambat 15 Des, tetapi sebenarnya belum perlu pesan sekarang.", PESAN, "saling bertentangan"),
    ("Ban ini jarang laku, sekitar 1 pcs tiap 7 minggu, dan stok 6 pcs masih cukup lama.", BELUM, "tidak bilang belum perlu"),
    ("Pesan 4.", PESAN, "terlalu pendek"),
    ("Pesan 4 pcs paling lambat 15 Des. " + "Penjualan stabil. " * 20, PESAN, "terlalu panjang"),
    ("**Pesan 4 pcs** paling lambat 15 Des karena stok tinggal 1 pcs.", PESAN, "markdown"),
    ("Pesan 4 pcs paling lambat 15 Des, lihat https://contoh.id untuk detail.", PESAN, "tautan"),
    ("Please order 4 pcs paling lambat 15 Des because stock is low.", PESAN, "bahasa Inggris"),
    (None, PESAN, "bukan teks"),
    (42, PESAN, "bukan teks"),
])
def test_periksa_menolak_kalimat_yang_salah(teks, fakta, sebab):
    assert periksa(teks, fakta) is None, sebab


def test_fakta_hanya_angka_dan_tanggal_dari_restock():
    r = {"saran_jumlah": 3, "saran_tanggal": date(2026, 12, 18), "habis": date(2026, 12, 23), "prediksi_kebutuhan": 2,
         "safety_stock": 2}
    f = fakta_rekomendasi(r, 1.04, 2, 5, date(2026, 12, 14), 52)
    assert f == {"laku": "sekitar 1 pcs per minggu", "stok": 2, "perkiraan_habis": "23 Des", "saran_jumlah": 3,
                 "pesan_paling_lambat": "18 Des", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"}
    hari_ini = fakta_rekomendasi(r | {"saran_tanggal": date(2026, 12, 14)}, 1.04, 0, 5, date(2026, 12, 14), 3)
    assert hari_ini["pesan_paling_lambat"] == "hari ini" and hari_ini["riwayat_minggu"] == 3
    assert hari_ini["perkiraan_habis"] is None  # stok kosong tidak punya tanggal habis
    belum = fakta_rekomendasi(r | {"saran_jumlah": 0, "habis": None}, 0.1, 9, 5, date(2026, 7, 6), 52)
    assert belum["pesan_paling_lambat"] is None and belum["musim"] == "musim biasa"
    assert belum["laku"] == "jarang, sekitar 1 pcs tiap 10 minggu"


# ---------------------------------------------------------------- pemanggilan berkelompok

def test_semua_berhasil_dan_dikirim_sesuai_prioritas():
    fakta = [PESAN | {"saran_jumlah": n + 1} for n in range(7)]
    p = Palsu()
    hasil, gagal = tulis_penjelasan(fakta, [6, 5, 4, 3, 2, 1, 0], g(p, paralel=1))
    assert not gagal and sorted(hasil) == list(range(7))
    assert [b["saran_jumlah"] for b in p.panggilan[0][0]] == [7, 6, 5]  # kelompok pertama = paling mendesak
    assert [len(c[0]) for c in p.panggilan] == [3, 3, 1]
    assert all([b["id"] for b in c[0]] == list(range(len(c[0]))) for c in p.panggilan)


def test_cache_mencegah_panggilan_ulang_untuk_fakta_yang_sama():
    fakta = [PESAN, BELUM]
    setelan = g(Palsu())
    tulis_penjelasan(fakta, [0, 1], setelan)
    hasil, gagal = tulis_penjelasan(fakta, [0, 1], setelan)
    assert len(setelan.penulis.panggilan) == 1 and not gagal and len(hasil) == 2


def test_kuota_habis_berhenti_mengirim_dan_tidak_mengulang():
    def kuota(_):
        raise KuotaHabis("RESOURCE_EXHAUSTED")
    p = Palsu(kuota)
    hasil, gagal = tulis_penjelasan([PESAN] * 12, list(range(12)), g(p, paralel=1))
    assert hasil == {} and gagal == {"kuota": 12} and len(p.panggilan) == 1


def test_gemini_lambat_dibatasi_waktu():
    p = Palsu(jeda=30)
    mulai = time.monotonic()
    hasil, gagal = tulis_penjelasan([PESAN] * 9, list(range(9)), g(p, batas_detik=2, paralel=2))
    assert time.monotonic() - mulai < 5
    assert hasil == {} and sum(gagal.values()) == 9 and set(gagal) == {"waktu"}


def test_sebagian_lambat_yang_sudah_selesai_tetap_dipakai():
    def cara(butir):
        if butir[0]["saran_jumlah"] == 99:
            time.sleep(6)
        return [{"id": b["id"], "penjelasan": kalimat_benar(b)} for b in butir]
    fakta = [PESAN] * 3 + [PESAN | {"saran_jumlah": 99}] * 3
    hasil, gagal = tulis_penjelasan(fakta, list(range(6)), g(Palsu(cara), batas_detik=2, paralel=2))
    assert sorted(hasil) == [0, 1, 2] and gagal == {"waktu": 3}


def test_galat_sesaat_diulang_sekali():
    hitung = {"n": 0}

    def cara(butir):
        hitung["n"] += 1
        if hitung["n"] == 1:
            raise ConnectionError("putus")
        return [{"id": b["id"], "penjelasan": kalimat_benar(b)} for b in butir]
    hasil, gagal = tulis_penjelasan([PESAN] * 3, [0, 1, 2], g(Palsu(cara), paralel=1, batas_detik=30))
    assert len(hasil) == 3 and not gagal and hitung["n"] == 2


def test_galat_terus_menerus_memakai_templat():
    def cara(_):
        raise RuntimeError("503")
    p = Palsu(cara)
    hasil, gagal = tulis_penjelasan([PESAN] * 3, [0, 1, 2], g(p, paralel=1, batas_detik=30))
    assert hasil == {} and gagal == {"galat": 3} and len(p.panggilan) == 2


@pytest.mark.parametrize("jawaban", [
    {"hasil": "bukan daftar"},
    [{"id": "0", "penjelasan": "Pesan 4 pcs paling lambat 15 Des."}],
    [{"id": 7, "penjelasan": kalimat_benar(PESAN)}],
    [{"penjelasan": kalimat_benar(PESAN)}],
    ["teks lepas"],
    [],
])
def test_jawaban_rusak_ditolak_per_butir(jawaban):
    hasil, gagal = tulis_penjelasan([PESAN], [0], g(Palsu(lambda _: jawaban)))
    assert hasil == {} and gagal == {"ditolak": 1}


def test_id_ganda_memakai_yang_pertama_dan_butir_tanpa_jawaban_memakai_templat():
    def cara(butir):
        return [{"id": 0, "penjelasan": kalimat_benar(butir[0])}, {"id": 0, "penjelasan": "Pesan 4."}]
    hasil, gagal = tulis_penjelasan([PESAN, PESAN], [0, 1], g(Palsu(cara)))
    assert list(hasil) == [0] and gagal == {"ditolak": 1}


def test_angka_karangan_diganti_templat_hanya_untuk_butir_itu():
    def cara(butir):
        return [{"id": 0, "penjelasan": kalimat_benar(butir[0])},
                {"id": 1, "penjelasan": "Laku 9 pcs per minggu. Pesan 4 pcs paling lambat 15 Des."}]
    hasil, gagal = tulis_penjelasan([PESAN, PESAN], [0, 1], g(Palsu(cara)))
    assert list(hasil) == [0] and gagal == {"ditolak": 1}


def test_pesan_peringatan_menyebut_jumlah_dan_alasan():
    from collections import Counter
    assert pesan_peringatan(10, 10, Counter()) is None
    teks = pesan_peringatan(10, 4, Counter({"kuota": 5, "ditolak": 1}))
    assert teks == ("Penjelasan AI generatif dipakai untuk 4 dari 10 rekomendasi. Sisanya memakai penjelasan "
                    "templat karena batas kuota Gemini sedang tercapai, sebagian jawaban Gemini tidak lolos pemeriksaan.")


# ---------------------------------------------------------------- di dalam layanan

def hitung(isi, generatif=None):
    return proses(Permintaan.model_validate(isi), VERSI, SENIN_0200_WIB, generatif)


def test_layanan_memakai_kalimat_gemini_tanpa_mengubah_angka():
    isi = permintaan()
    templat = hitung(isi)
    p = Palsu()
    ai = hitung(isi, g(p, ukuran_kelompok=60))
    assert ai["prediksi"] == templat["prediksi"] and ai["peringatan"] == templat["peringatan"]
    for a, t in zip(ai["rekomendasi"], templat["rekomendasi"]):
        lain = {"penjelasan", "penjelasan_sumber"}
        assert {k: v for k, v in a.items() if k not in lain} == {k: v for k, v in t.items() if k not in lain}
        assert (a["penjelasan_sumber"], t["penjelasan_sumber"]) == ("gemini", "templat")
        assert a["penjelasan"] != t["penjelasan"] and 0 < len(a["penjelasan"]) <= 300
        assert f"Pesan {a['saran_jumlah']} pcs" in a["penjelasan"] or "Belum perlu pesan" in a["penjelasan"]


def test_layanan_tidak_mengirim_kode_merek_atau_ukuran_ke_gemini():
    p = Palsu()
    hitung(permintaan(), g(p, ukuran_kelompok=60))
    terkirim = json.dumps([c[0] for c in p.panggilan], ensure_ascii=False)
    for rahasia in ("BAN-", "Dunlop", "185/65", "BTU", "KRG", "produk_kode", "cabang_kode", "harga"):
        assert rahasia not in terkirim
    assert set().union(*(b.keys() for c in p.panggilan for b in c[0])) <= {
        "id", "laku", "stok", "perkiraan_habis", "saran_jumlah", "pesan_paling_lambat", "lead_time_hari", "musim",
        "riwayat_minggu"}


def test_layanan_kuota_habis_tetap_menjawab_dengan_templat_dan_peringatan():
    def kuota(_):
        raise KuotaHabis("429")
    isi = permintaan()
    templat = hitung(isi)
    ai = hitung(isi, g(Palsu(kuota)))
    assert ai["rekomendasi"] == templat["rekomendasi"]
    assert ai["peringatan"] == templat["peringatan"] + [
        "Penjelasan AI generatif dipakai untuk 0 dari 8 rekomendasi. Sisanya memakai penjelasan templat karena "
        "batas kuota Gemini sedang tercapai."]


def test_api_dengan_gemini_palsu_lolos_kontrak(monkeypatch):
    klien = TestClient(buat_app("rahasia", INFO, g(Palsu(), ukuran_kelompok=60)), raise_server_exceptions=False)
    r = klien.post("/v1/prediksi", json=permintaan(), headers=KUNCI)
    assert r.status_code == 200
    assert all(0 < len(b["penjelasan"]) <= 300 for b in r.json()["rekomendasi"])
    assert all(b["penjelasan"].startswith("Laku ") for b in r.json()["rekomendasi"])


def test_api_gemini_galat_tak_terduga_tidak_menjadi_500():
    def rusak(_):
        raise ValueError("JSON rusak")
    klien = TestClient(buat_app("rahasia", INFO, g(Palsu(rusak))), raise_server_exceptions=False)
    r = klien.post("/v1/prediksi", json=permintaan(), headers=KUNCI)
    assert r.status_code == 200 and "Gemini sedang galat" in r.json()["peringatan"][-1]


# ---------------------------------------------------------------- setelan dari env

def test_tanpa_kunci_gemini_memakai_templat():
    setelan = generatif_dari_env()
    assert setelan.penulis is None
    assert setelan.batas_detik == gen.BATAS_DETIK_BAWAAN


def test_setelan_env_dibatasi_supaya_tidak_melewati_waktu_tunggu_back_end(monkeypatch):
    monkeypatch.setenv("GEMINI_BATAS_DETIK", "500")
    monkeypatch.setenv("GEMINI_UKURAN_KELOMPOK", "0")
    monkeypatch.setenv("GEMINI_PARALEL", "bukan angka")
    setelan = generatif_dari_env()
    assert (setelan.batas_detik, setelan.ukuran_kelompok, setelan.paralel) == (90, 1, gen.PARALEL_BAWAAN)


# ---------------------------------------------------------------- SDK google-genai (tanpa jaringan)

def test_penulis_gemini_mengirim_prompt_terstruktur_dan_mematikan_ulang_otomatis(monkeypatch):
    pytest.importorskip("google.genai")
    setelan = None

    class Jawaban:
        text = json.dumps({"hasil": [{"id": 0, "penjelasan": kalimat_benar(PESAN)}]})

    def palsu(self, *, model, contents, config):
        nonlocal setelan
        setelan = {"model": model, "contents": contents, "config": config}
        return Jawaban()

    from google.genai import models
    monkeypatch.setattr(models.Models, "generate_content", palsu)
    monkeypatch.setenv("GEMINI_API_KEY", "kunci-uji")
    penulis = generatif_dari_env().penulis
    assert penulis.model == gen.MODEL_BAWAAN
    assert penulis._klien._api_client._http_options.retry_options.attempts == 1
    assert penulis.tulis([{"id": 0, **PESAN}], 12.5) == [{"id": 0, "penjelasan": kalimat_benar(PESAN)}]
    c = setelan["config"]
    assert c.system_instruction == SISTEM and c.response_mime_type == "application/json"
    assert c.response_json_schema == gen.SKEMA and c.http_options.timeout == 12500
    peran = [x["role"] for x in setelan["contents"]]
    assert peran == ["user", "model"] * len(CONTOH) + ["user"]
    assert json.loads(setelan["contents"][-1]["parts"][0]["text"]) == [{"id": 0, **PESAN}]


@pytest.mark.parametrize("kode, harapan", [(429, KuotaHabis), (402, KuotaHabis), (503, "APIError"), (400, "APIError")])
def test_penulis_gemini_membedakan_kuota_dari_galat_lain(monkeypatch, kode, harapan):
    pytest.importorskip("google.genai")
    from google.genai import errors, models

    def gagal(self, **_):
        raise errors.APIError(kode, {"error": {"code": kode, "message": "uji", "status": "UJI"}})
    monkeypatch.setattr(models.Models, "generate_content", gagal)
    penulis = gen.PenulisGemini("kunci-uji")
    with pytest.raises(KuotaHabis if harapan is KuotaHabis else errors.APIError) as e:
        penulis.tulis([{"id": 0, **PESAN}], 5)
    assert harapan is KuotaHabis or not isinstance(e.value, KuotaHabis)


def test_riwayat_pendek_wajib_disebut_masih_kasar():
    f = PESAN | {"riwayat_minggu": 4}
    assert periksa("Laku sekitar 2,5 pcs per minggu. Pesan 4 pcs paling lambat 15 Des karena riwayat baru 4 minggu.", f) is None
    assert periksa("Laku sekitar 2,5 pcs per minggu. Pesan 4 pcs paling lambat 15 Des. Riwayat baru 4 minggu, "
                   "jadi angkanya masih kasar.", f)


def test_prompt_melarang_laku_jarang_diubah_ke_desimal():
    """Uji Gemini sungguhan: "1 pcs tiap 3 minggu" pernah ditulis "0,3 pcs per minggu" lalu ditolak pemeriksaan."""
    assert "jangan diubah" in SISTEM and "desimal" in SISTEM
    f = {"laku": "jarang, sekitar 1 pcs tiap 3 minggu", "stok": 1, "perkiraan_habis": "10 Jan", "saran_jumlah": 2,
         "pesan_paling_lambat": "25 Des", "lead_time_hari": 12, "musim": "musim biasa"}
    assert periksa("Stok 1 habis 10 Jan, laku 0,3 pcs per minggu. Pesan 2 pcs paling lambat 25 Des.", f) is None
    assert periksa("Jarang laku, sekitar 1 pcs tiap 3 minggu, stok 1 habis 10 Jan. Pesan 2 pcs paling lambat 25 Des.", f)


def test_contoh_few_shot_mencakup_stok_kosong_dengan_riwayat_pendek():
    masukan = [b for isi, _ in CONTOH for b in isi]
    assert any(b["stok"] == 0 and "riwayat_minggu" in b and b["saran_jumlah"] > 0 for b in masukan)
    assert any("tiap" in b["laku"] and b["saran_jumlah"] > 0 for b in masukan)
    assert any(b["stok"] == 0 and b["saran_jumlah"] == 0 for b in masukan)  # dulu dijawab "Belum perlu pesan." saja


# ---------------------------------------------------------------- koreksi review FS (PR #32)

TERTUKAR = PESAN | {"stok": 2, "saran_jumlah": 6, "perkiraan_habis": None, "pesan_paling_lambat": "hari ini"}


def test_angka_stok_dan_pesan_yang_tertukar_ditolak():
    assert periksa("Laku sekitar 2,5 pcs per minggu. Stok masih 6 pcs, pesan 2 pcs hari ini.", TERTUKAR) is None
    assert periksa("Laku sekitar 2,5 pcs per minggu. Stok masih 2 pcs, pesan 6 pcs hari ini.", TERTUKAR)


@pytest.mark.parametrize("teks", [
    "Laku sekitar 2,5 pcs per minggu dan stok tinggal 1, jadi pesan paling lambat 15 Des sebanyak 4 pcs.",
    "Sisa stok 1 pcs habis 16 Des karena laku sekitar 2,5 pcs per minggu. Pesan 4 pcs paling lambat 15 Des.",
    "Laku sekitar 2,5 pcs per minggu, stok 1 pcs. Pesan paling lambat 15 Des, sebanyak 4 pcs, karena kiriman 5 hari.",
])
def test_susunan_kalimat_yang_wajar_tetap_lolos(teks):
    assert periksa(teks, PESAN) == teks


@pytest.mark.parametrize("teks", [
    "Laku sekitar 2,5 pcs per minggu dan stok tinggal 4. Pesan 1 pcs paling lambat 15 Des.",
    "Laku sekitar 2,5 pcs per minggu. Sisa 4 pcs, jadi pesan 4 pcs paling lambat 15 Des.",
    "Stok 1 pcs habis 16 Des. Pesan paling lambat 15 Des sebanyak 1 pcs, padahal perlu 4 pcs.",
])
def test_angka_di_tempat_yang_salah_ditolak(teks):
    assert periksa(teks, PESAN) is None


MINIMUM = {"laku": "hampir tidak pernah laku", "stok": 2, "perkiraan_habis": None, "saran_jumlah": 1,
           "pesan_paling_lambat": "hari ini", "lead_time_hari": 5, "musim": "musim biasa", "batas_minimum": 2}


def test_saran_karena_batas_minimum_wajib_menyebut_batasnya():
    tanpa = "Ban ini hampir tidak pernah laku dan stok 2 pcs cukup untuk beberapa bulan. Pesan 1 pcs hari ini."
    dengan = ("Ban ini hampir tidak pernah laku, tetapi batas minimum stoknya 2 pcs. Pesan 1 pcs hari ini supaya stok "
              "tidak turun di bawah batas minimum.")
    assert periksa(tanpa, MINIMUM) is None
    assert periksa(dengan, MINIMUM) == dengan


def test_fakta_minimum_dikirim_jika_menentukan_jumlah_atau_stok_mencapai_batas():
    r = {"saran_jumlah": 1, "saran_tanggal": date(2026, 12, 14), "habis": None, "karena_minimum": True,
         "batas_minimum": 2}
    assert fakta_rekomendasi(r, 0.001, 2, 5, date(2026, 12, 14), 52)["batas_minimum"] == 2
    prediksi = r | {"karena_minimum": False}
    assert fakta_rekomendasi(prediksi, 3.0, 0, 5, date(2026, 12, 14), 52)["batas_minimum"] == 2
    assert "batas_minimum" not in fakta_rekomendasi(prediksi, 3.0, 3, 5, date(2026, 12, 14), 52)


def test_templat_batas_minimum_juga_lolos_pemeriksaan():
    from asah_ai.restock import jelaskan
    r = {"saran_jumlah": 1, "saran_tanggal": date(2026, 12, 14), "habis": None, "karena_minimum": True,
         "batas_minimum": 2}
    teks = jelaskan(r, 0.001, 2, 5, date(2026, 12, 14), 52)
    assert "batas minimum 2 pcs" in teks
    assert periksa(teks, fakta_rekomendasi(r, 0.001, 2, 5, date(2026, 12, 14), 52)) == teks


# ---------------------------------------------------------------- penanda angka (usulan review FS)

def test_penanda_diisi_angka_dari_program():
    assert terima("Laku sekitar 2,5 pcs per minggu. Stok masih {stok} pcs, pesan {saran} pcs hari ini.", TERTUKAR) == \
        "Laku sekitar 2,5 pcs per minggu. Stok masih 2 pcs, pesan 6 pcs hari ini."


@pytest.mark.parametrize("teks, sebab", [
    ("Laku sekitar 2,5 pcs per minggu. Stok masih 6 pcs, pesan 2 pcs hari ini.", "angka mentah tertukar"),
    ("Laku sekitar 2,5 pcs per minggu. Stok masih 2 pcs, pesan 6 pcs hari ini.", "angka mentah walau benar"),
    ("Laku sekitar 2,5 pcs per minggu, 6 pcs stok tersisa, 2 pcs perlu dipesan hari ini.", "angka sebelum kata kunci"),
    ("Laku sekitar 2,5 pcs per minggu. Stok masih {saran} pcs, pesan {stok} pcs hari ini.", "penanda tertukar"),
    ("Laku sekitar 2,5 pcs per minggu, stok {stok} pcs. Pesan {saran} pcs hari ini, harga {harga}.", "penanda asing"),
    ("Laku sekitar 2,5 pcs per minggu, stok {stok} pcs. Pesan {saran} pcs hari ini, batas {batas}.", "batas tidak ada"),
    ("Laku sekitar 2,5 pcs per minggu, stok {stok pcs. Pesan {saran} pcs hari ini.", "kurung tidak lengkap"),
])
def test_kalimat_tanpa_penanda_atau_penanda_salah_ditolak(teks, sebab):
    assert terima(teks, TERTUKAR) is None, sebab


def test_hanya_angka_laku_lead_time_dan_riwayat_boleh_mentah():
    f = PESAN | {"riwayat_minggu": 4}
    teks = ("Laku 2,5 pcs/minggu dan stok {stok} pcs habis 16 Des. Pesan {saran} pcs paling lambat 15 Des karena "
            "kiriman 5 hari. Riwayat baru 4 minggu, jadi angkanya masih kasar.")
    assert terima(teks, f) is None
    bertanda = teks.replace("16 Des", "{habis}").replace("15 Des", "{tenggat}")
    assert terima(bertanda, f) == teks.replace("{stok}", "1").replace("{saran}", "4")


def test_stok_kosong_dengan_laju_jual_tidak_ditolak():
    """Uji Gemini: "Stok kosong dengan penjualan 0,5 pcs/minggu" pernah ditolak karena 0,5 dibaca sebagai stok."""
    f = {"laku": "sekitar 0,5 pcs per minggu", "stok": 0, "perkiraan_habis": None, "saran_jumlah": 3,
         "pesan_paling_lambat": "hari ini", "lead_time_hari": 5, "musim": "musim hujan, penjualan biasanya lebih ramai"}
    teks = "Stok kosong dengan penjualan 0,5 pcs/minggu di musim hujan. Pesan {saran} pcs hari ini."
    assert terima(teks, f) == teks.replace("{saran}", "3")


def test_batas_minimum_ditulis_dengan_penanda():
    teks = "Ban ini hampir tidak pernah laku, tetapi batas minimum stoknya {batas} pcs. Pesan {saran} pcs hari ini."
    assert terima(teks, MINIMUM) == teks.replace("{batas}", "2").replace("{saran}", "1")
    assert terima(teks.replace("{batas}", "2"), MINIMUM) is None


def test_penanda_fakta_lain_juga_diisi():
    teks = "Ban ini laku {laku}, stok {stok} pcs habis {habis}. Pesan {saran} pcs paling lambat {tenggat}, kiriman {lead} hari."
    assert terima(teks, PESAN) == ("Ban ini laku sekitar 2,5 pcs per minggu, stok 1 pcs habis 16 Des. Pesan 4 pcs paling "
                                   "lambat 15 Des, kiriman 5 hari.")
    assert terima("Laku {laku}, stok {stok} pcs. Belum perlu pesan, habis {habis}.", BELUM) is None  # habis null


def test_penjelasan_sumber_menandai_kalimat_gemini_dan_templat():
    """Butir yang kalimat Gemini-nya ditolak memakai templat dan ditandai "templat", supaya aplikasi tidak
    memberi label "Dibuat otomatis oleh AI" pada kalimat templat."""
    def cara(butir):
        return [{"id": b["id"], "penjelasan": kalimat_benar(b) if b["id"] % 2 == 0 else "Pesan 4."} for b in butir]
    isi = permintaan()
    templat = hitung(isi)
    ai = hitung(isi, g(Palsu(cara), ukuran_kelompok=60))
    assert {b["penjelasan_sumber"] for b in templat["rekomendasi"]} == {"templat"}
    sumber = [b["penjelasan_sumber"] for b in ai["rekomendasi"]]
    assert sumber == ["gemini" if a["penjelasan"] != t["penjelasan"] else "templat"
                      for a, t in zip(ai["rekomendasi"], templat["rekomendasi"])]
    assert sumber.count("gemini") == (len(sumber) + 1) // 2


@pytest.mark.parametrize("teks", [
    "Stok {stok} pcs habis 20 Des. Pesan {saran} pcs paling lambat 17 Des.",
    "Stok {stok} pcs habis 17 Des. Pesan {saran} pcs paling lambat 20 Des.",
    "Stok {stok} pcs habis {tenggat}. Pesan {saran} pcs paling lambat {habis}.",
    "Stok {stok} pcs habis {tenggat}. Pesan {saran} pcs paling lambat {tenggat}.",
    "Kiriman butuh {stok} hari. Pesan {saran} pcs paling lambat {tenggat}.",
    "Stok {stok} pcs. Pesan {saran} pcs paling lambat {tenggat}, kiriman {saran} hari.",
    "Stok {stok} pcs. Pesan {saran} pcs paling lambat {stok} Des, tenggat {tenggat}.",
    "Stok 4 pcs habis {habis}. Pesan 1 pcs paling lambat {tenggat}.",
    "Stok {saran} pcs habis {habis}. Pesan {stok} pcs paling lambat {tenggat}.",
])
def test_tiruan_menolak_angka_tanggal_dan_penanda_yang_salah_per_butir(teks):
    fakta = PESAN | {"perkiraan_habis": "17 Des", "pesan_paling_lambat": "20 Des"}
    benar = "Stok {stok} pcs habis {habis}. Pesan {saran} pcs paling lambat {tenggat}, kiriman {lead} hari."
    p = Palsu(lambda _: [{"id": 0, "penjelasan": teks}, {"id": 1, "penjelasan": benar}])
    hasil, gagal = tulis_penjelasan([fakta, fakta], [0, 1], g(p))
    assert hasil == {1: "Stok 1 pcs habis 17 Des. Pesan 4 pcs paling lambat 20 Des, kiriman 5 hari."}
    assert gagal == {"ditolak": 1}


@pytest.mark.parametrize("teks", [
    "Stok 1 pcs habis 15 Des. Pesan 4 pcs paling lambat 16 Des.",
    "Stok 1 pcs habis 15 Des. Pesan 4 pcs paling lambat 15 Des.",
    "Stok 1 pcs. Pesan 4 pcs paling lambat 15 Des karena kiriman butuh 1 hari.",
])
def test_periksa_menolak_tanggal_dan_lama_kirim_yang_salah(teks):
    assert periksa(teks, PESAN) is None


def test_penanda_tidak_boleh_bertukar_meski_nilai_sama():
    f = PESAN | {"stok": 4, "lead_time_hari": 4, "perkiraan_habis": "15 Des"}
    assert terima("Stok {saran} pcs habis {habis}. Pesan {stok} pcs paling lambat {tenggat}.", f) is None
    assert terima("Stok {stok} pcs habis {tenggat}. Pesan {saran} pcs paling lambat {habis}.", f) is None
    assert terima("Kiriman butuh {stok} hari. Pesan {saran} pcs paling lambat {tenggat}.", f) is None


def test_layanan_mempertahankan_templat_jika_penanda_lama_kirim_salah():
    isi = permintaan(laju=(8,))
    templat = hitung(isi)
    assert all(r["saran_jumlah"] for r in templat["rekomendasi"])

    def cara(butir):
        return [{"id": b["id"], "penjelasan": kalimat_benar(b) + " Kiriman butuh {laku} hari."} for b in butir]

    ai = hitung(isi, g(Palsu(cara)))
    assert ai["rekomendasi"] == templat["rekomendasi"]
    assert "tidak lolos pemeriksaan" in ai["peringatan"][-1]


def test_tanggal_habis_tidak_menggantikan_tenggat_yang_sama():
    f = PESAN | {"perkiraan_habis": "15 Des"}
    assert periksa("Stok 1 pcs habis 15 Des. Pesan 4 pcs segera.", f) is None


@pytest.mark.parametrize("klaim", [
    "Cukup dua minggu", "Kiriman butuh TIGA hari", "Kiriman butuh lima hari", "Tersisa satu pcs",
    "Stok nol", "Pesan sebelas pcs", "Laku dua puluh pcs", "Habis sebulan lagi", "Cukup seminggu",
    "Kiriman sehari", "Cukup setengah bulan", "Habis dalam seratus hari", "Pesan selusin ban",
])
def test_tiruan_menolak_bilangan_kata_meski_angkanya_ada_di_fakta(klaim):
    teks = kalimat_benar(PESAN) + f" {klaim}."
    p = Palsu(lambda _: [{"id": 0, "penjelasan": teks}])
    hasil, gagal = tulis_penjelasan([PESAN], [0], g(p))
    assert hasil == {} and gagal == {"ditolak": 1}


def test_penanda_lama_kirim_tetap_lolos_tanpa_bilangan_kata():
    teks = kalimat_benar(PESAN) + " Kiriman butuh {lead} hari."
    assert terima(teks, PESAN).endswith("Kiriman butuh 5 hari.")


@pytest.mark.parametrize("stok", [1, 2])
def test_tiruan_wajib_menyebut_minimum_meski_jumlah_dari_prediksi(stok):
    isi = permintaan(laju=(8,))
    for s in isi["stok"]:
        s.update(jumlah=stok, batas_minimum=2)
    templat = hitung(isi)
    ai = hitung(isi, g(Palsu()))
    assert ai["rekomendasi"] == templat["rekomendasi"]
    assert all("batas minimum 2 pcs" in r["penjelasan"] for r in ai["rekomendasi"])

    def cara(butir):
        return [{"id": b["id"], "penjelasan": kalimat_benar(b) + " Jaga batas minimum {batas} pcs."} for b in butir]

    benar = hitung(isi, g(Palsu(cara)))
    assert all(r["penjelasan_sumber"] == "gemini" and "minimum 2 pcs" in r["penjelasan"]
               for r in benar["rekomendasi"])


def test_minimum_tidak_boleh_disertai_klaim_stok_cukup_berbulan_bulan():
    teks = ("Stok {stok} pcs cukup untuk beberapa bulan. Pesan {saran} pcs {tenggat} "
            "untuk menjaga batas minimum {batas} pcs.")
    assert terima(teks, MINIMUM) is None
