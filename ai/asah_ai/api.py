"""Layanan HTTP. Kontraknya ada di KONTRAK-API-AI.md.

Back-end memanggil kesehatan, model, lalu prediksi, dan menolak hasil kalau versi_model ketiganya berbeda.
Karena itu versi_model tetap untuk satu rilis (info_model.py), dan layanan tidak menyimpan status.
"""
import logging
import os
import secrets
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader
from starlette.exceptions import HTTPException as StarletteHTTPException

from .generatif import Generatif, generatif_dari_env
from .info_model import baca_info
from .layanan import DataTidakBisaDiproses, Permintaan, proses

log = logging.getLogger("asah_ai")
KUNCI_HEADER = APIKeyHeader(name="X-Api-Key", auto_error=False, description="Isi dengan nilai env AI_API_KEY.")
GALAT = {"content": {"application/json": {"example": {"galat": {"kode": "kode_galat", "pesan": "Penjelasan singkat."}}}}}


def galat(status: int, kode: str, pesan: str) -> JSONResponse:
    return JSONResponse({"galat": {"kode": kode, "pesan": pesan}}, status_code=status)


def buat_app(kunci: str | None = None, info: dict | None = None, generatif: Generatif | None = None,
             dokumentasi: bool | None = None) -> FastAPI:
    """`generatif` kosong berarti dibaca dari env GEMINI_* (lihat generatif.py).

    Swagger (/docs) dan /openapi.json tidak memakai kunci, jadi hanya dibuka kalau `dokumentasi` True atau env
    AI_DOKUMENTASI=1. Pakai untuk mencoba di lokal; di server biarkan mati.
    """
    kunci = kunci or os.environ.get("AI_API_KEY")
    if dokumentasi is None:
        dokumentasi = os.environ.get("AI_DOKUMENTASI", "").strip() == "1"
    if not kunci:
        raise RuntimeError("Isi env AI_API_KEY sebelum menjalankan layanan.")
    info = info or baca_info()
    generatif = generatif or generatif_dari_env()

    def wajib_kunci(x_api_key: Annotated[str | None, Depends(KUNCI_HEADER)]):
        if not secrets.compare_digest((x_api_key or "").encode(), kunci.encode()):
            raise HTTPException(401, "Kunci API tidak ada atau salah.")

    app = FastAPI(
        title="Layanan AI BejoStock",
        version="1",
        description="Prediksi penjualan mingguan dan rekomendasi restock Bejo Ban. Tekan Authorize dan isi "
                    "kunci dari env AI_API_KEY sebelum mencoba. versi_model sama di ketiga alamat selama satu rilis.",
        dependencies=[Depends(wajib_kunci)],
        docs_url="/docs" if dokumentasi else None,
        openapi_url="/openapi.json" if dokumentasi else None,
        redoc_url=None,
        responses={401: {"description": "Kunci tidak ada atau salah", **GALAT},
                   500: {"description": "Layanan gagal", **GALAT}},
    )

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, e: StarletteHTTPException):
        return galat(e.status_code, {401: "kunci_salah", 404: "tidak_ditemukan"}.get(e.status_code, "permintaan_salah"), str(e.detail))

    @app.exception_handler(RequestValidationError)
    async def _format(_: Request, e: RequestValidationError):
        rinci = "; ".join(f"{'.'.join(map(str, x['loc'][1:]))}: {x['msg']}" for x in e.errors()[:5])
        return galat(400, "format_salah", f"Format permintaan salah. {rinci}")

    @app.exception_handler(DataTidakBisaDiproses)
    async def _data(_: Request, e: DataTidakBisaDiproses):
        return galat(422, e.kode, str(e))

    @app.exception_handler(Exception)
    async def _umum(_: Request, e: Exception):
        log.error("Galat tidak terduga", exc_info=e)
        return galat(500, "galat_layanan", "Layanan AI gagal memproses permintaan.")

    @app.get("/v1/kesehatan", summary="Cek layanan hidup")
    def kesehatan():
        return {"status": "ok", "versi_model": info["versi_model"]}

    @app.get("/v1/model", summary="Info model terpasang dan metrik evaluasinya")
    def model():
        """Metrik berasal dari backtest pada data penjualan DS. Model tetap dihitung ulang di setiap prediksi."""
        return info

    @app.post("/v1/prediksi", summary="Hitung prediksi dan rekomendasi restock",
              responses={400: {"description": "Format permintaan salah", **GALAT},
                         422: {"description": "Data tidak bisa diproses", **GALAT}})
    def prediksi(permintaan: Permintaan):
        """Model dihitung ulang dari riwayat yang dikirim, memakai versi_model yang sama dengan GET /v1/model.

        `penjelasan` ditulis Gemini kalau GEMINI_API_KEY diisi. Kalau Gemini lambat, kuota habis, atau kalimatnya
        tidak lolos pemeriksaan, penjelasan memakai templat dan alasannya disebut di `peringatan`.
        """
        return JSONResponse(proses(permintaan, info["versi_model"], generatif=generatif))

    return app
