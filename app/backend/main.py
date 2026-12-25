"""FastAPI application entrypoint for the Industrial Defect Classification API.

Phase 5 – Step 5.9: Implements application factory, centralized error handling,
`GET /health`, and `GET /categories`. Does NOT preload the backbone or all 15
memory banks during startup, and does NOT implement `/predict` or `/predict/batch`.
"""

from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.backend.config import BackendSettings, get_settings
from app.backend.inference import CalibrationLookupError, InferenceError, PatchCoreInferenceEngine
from app.backend.memory_bank_manager import MemoryBankError, PatchCoreMemoryBankManager
from app.backend.model_manager import ModelManagerError, PatchCoreModelManager
from app.backend.preprocessing import ImagePreprocessingError
from app.backend.routes.categories import router as categories_router
from app.backend.routes.health import router as health_router
from app.backend.routes.predictions import router as predictions_router
from app.backend.schemas import ErrorResponse
from app.backend.serializer import SerializationError


def _error_response(status_code: int, error_code: str, message: str, request: Request) -> JSONResponse:
    req_id = request.headers.get("X-Request-ID") or f"req_{uuid.uuid4().hex[:12]}"
    body = ErrorResponse(error_code=error_code, message=message, request_id=req_id)
    return JSONResponse(status_code=status_code, content=body.model_dump(mode="json"))


def create_app(
    settings: BackendSettings | None = None,
    model_manager: PatchCoreModelManager | None = None,
    memory_bank_manager: PatchCoreMemoryBankManager | None = None,
    inference_engine: PatchCoreInferenceEngine | None = None,
) -> FastAPI:
    """Create and configure the FastAPI application without loading model weights."""
    cfg = settings or get_settings()
    mm = model_manager or PatchCoreModelManager(cfg)
    bm = memory_bank_manager or PatchCoreMemoryBankManager(cfg)
    ie = inference_engine or PatchCoreInferenceEngine(
        settings=cfg,
        model_manager=mm,
        memory_bank_manager=bm,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        # Intentionally lazy: do not load backbone or all 15 memory banks at startup.
        yield
        mm.close()

    app = FastAPI(
        title=cfg.app_name,
        description="PatchCore industrial anomaly detection and localization API (Phase 5).",
        version=cfg.app_version,
        debug=cfg.debug,
        lifespan=lifespan,
    )

    # Store shared managers on app.state (single source of truth for routers)
    app.state.settings = cfg
    app.state.model_manager = mm
    app.state.memory_bank_manager = bm
    app.state.inference_engine = ie

    # Opt-in CORS only when explicit origins are configured (wildcard '*' is rejected in settings)
    if cfg.cors_allow_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=list(cfg.cors_allow_origins),
            allow_credentials=True,
            allow_methods=["GET", "POST", "OPTIONS"],
            allow_headers=["*"],
        )

    # Centralized exception handlers (never expose tracebacks or local paths)
    @app.exception_handler(HTTPException)
    async def _http_exc_handler(request: Request, exc: HTTPException) -> JSONResponse:
        return _error_response(exc.status_code, f"HTTP_{exc.status_code}", str(exc.detail), request)

    @app.exception_handler(ImagePreprocessingError)
    async def _preprocess_exc_handler(request: Request, _exc: ImagePreprocessingError) -> JSONResponse:
        return _error_response(400, "INVALID_IMAGE", "Uploaded image failed validation.", request)

    @app.exception_handler(CalibrationLookupError)
    async def _cal_exc_handler(request: Request, _exc: CalibrationLookupError) -> JSONResponse:
        return _error_response(400, "INVALID_CALIBRATION", "Requested calibration method is invalid.", request)

    @app.exception_handler(InferenceError)
    async def _inference_exc_handler(request: Request, _exc: InferenceError) -> JSONResponse:
        return _error_response(400, "INFERENCE_ERROR", "Inference request could not be processed.", request)

    @app.exception_handler(MemoryBankError)
    async def _bank_exc_handler(request: Request, _exc: MemoryBankError) -> JSONResponse:
        return _error_response(503, "MEMORY_BANK_UNAVAILABLE", "Category memory bank is unavailable.", request)

    @app.exception_handler(ModelManagerError)
    async def _model_exc_handler(request: Request, _exc: ModelManagerError) -> JSONResponse:
        return _error_response(503, "MODEL_UNAVAILABLE", "Model backbone is unavailable.", request)

    @app.exception_handler(SerializationError)
    async def _serial_exc_handler(request: Request, _exc: SerializationError) -> JSONResponse:
        return _error_response(500, "SERIALIZATION_ERROR", "Failed to serialize prediction response.", request)

    app.include_router(health_router)
    app.include_router(categories_router)
    app.include_router(predictions_router)
    return app


app = create_app()
