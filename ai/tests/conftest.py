import os

import pytest

# Colab mengisi MPLBACKEND dengan backend notebook yang tidak bisa dipakai di luar notebook (dipakai Prophet).
if "matplotlib_inline" in os.environ.get("MPLBACKEND", ""):
    os.environ["MPLBACKEND"] = "Agg"


@pytest.fixture(autouse=True)
def tanpa_gemini_dari_env(monkeypatch):
    """Tes tidak boleh memanggil Gemini sungguhan walau GEMINI_API_KEY terisi di mesin penguji."""
    for nama in ("GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_BATAS_DETIK", "GEMINI_UKURAN_KELOMPOK", "GEMINI_PARALEL"):
        monkeypatch.delenv(nama, raising=False)
    monkeypatch.delenv("AI_DOKUMENTASI", raising=False)  # tes Swagger mengatur sendiri
