"""Health check endpoint (does NOT force backbone or memory-bank loading)."""

from __future__ import annotations

from fastapi import APIRouter, Request

from app.backend.schemas import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Check API health and readiness")
def get_health(request: Request) -> HealthResponse:
    settings = request.app.state.settings
    model_manager = request.app.state.model_manager
    bank_manager = request.app.state.memory_bank_manager

    cache_info = bank_manager.get_cache_info()
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        app_version=settings.app_version,
        device=settings.resolved_device,
        backbone_loaded=model_manager.is_loaded,
        cached_memory_banks=int(cache_info["cached_count"]),
        supported_categories_count=len(settings.supported_categories),
    )
