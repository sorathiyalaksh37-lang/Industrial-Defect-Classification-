"""Category listing endpoint for all 15 supported MVTec AD categories."""

from __future__ import annotations

from fastapi import APIRouter, Request

from app.backend.config import (
    SUPPORTED_CALIBRATION_METHODS,
    SUPPORTED_POST_PROCESSING_METHODS,
)
from app.backend.schemas import CategoriesResponse, CategoryItem

router = APIRouter(tags=["categories"])

_TEXTURE_CATEGORIES = frozenset({"carpet", "grid", "leather", "tile", "wood"})


@router.get("/categories", response_model=CategoriesResponse, summary="List supported categories")
def list_categories(request: Request) -> CategoriesResponse:
    bank_manager = request.app.state.memory_bank_manager
    inference_engine = request.app.state.inference_engine
    settings = request.app.state.settings

    items: list[CategoryItem] = []
    for cat in settings.supported_categories:
        cat_type = "Texture" if cat in _TEXTURE_CATEGORIES else "Object"
        cal_info = inference_engine.get_calibration_info(cat, settings.default_calibration_method)
        items.append(
            CategoryItem(
                name=cat,
                category_type=cat_type,
                memory_bank_available=bank_manager.category_exists(cat),
                calibration_available=cal_info.is_calibrated,
            )
        )

    return CategoriesResponse(
        categories=items,
        supported_calibration_methods=list(SUPPORTED_CALIBRATION_METHODS),
        supported_post_processing_methods=list(SUPPORTED_POST_PROCESSING_METHODS),
    )
