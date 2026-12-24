"""Pydantic v2 API request/response schemas (Phase 5 – Step 5.8)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.backend.config import CalibrationMethod, PostProcessingMethod


class ErrorResponse(BaseModel):
    """Structured error response returned by future API exception handlers."""

    error_code: str = Field(..., examples=["INVALID_CATEGORY"])
    message: str = Field(..., examples=["Unsupported category 'unknown'."])
    request_id: str | None = Field(default=None, examples=["req_123456"])


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"] = "ok"
    app_name: str
    app_version: str
    device: str
    backbone_loaded: bool
    cached_memory_banks: int = Field(ge=0)
    supported_categories_count: int = Field(ge=0)


class CategoryItem(BaseModel):
    name: str
    category_type: Literal["Object", "Texture"]
    memory_bank_available: bool
    calibration_available: bool


class CategoriesResponse(BaseModel):
    categories: list[CategoryItem]
    supported_calibration_methods: list[str]
    supported_post_processing_methods: list[str]


class CalibrationSchema(BaseModel):
    calibration_method: CalibrationMethod
    calibration_status: Literal["calibrated", "uncalibrated"]
    image_threshold: float | None = None
    pixel_threshold: float | None = None
    image_threshold_source: str | None = None
    pixel_threshold_source: str | None = None

    @model_validator(mode="after")
    def _consistent_status(self) -> "CalibrationSchema":
        if self.calibration_status == "calibrated" and self.image_threshold is None:
            raise ValueError("image_threshold must not be None when calibration_status is 'calibrated'")
        return self


class HeatmapPayload(BaseModel):
    """Base64-encoded PNG visualization plus original score range metadata."""

    mime_type: Literal["image/png"] = "image/png"
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    data_base64: str = Field(..., min_length=1)
    score_min: float
    score_max: float
    colormap: str = "jet"


class MaskPayload(BaseModel):
    mime_type: Literal["image/png"] = "image/png"
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    data_base64: str = Field(..., min_length=1)


class ModelInfoPublic(BaseModel):
    """Safe public subset of model metadata (never exposes local paths or weights)."""

    backbone: str
    weights: str
    feature_layers: list[str]
    feature_dim: int = Field(gt=0)
    memory_bank_shape: list[int]
    gaussian_sigma: float = Field(ge=0.0)


class PredictionResponse(BaseModel):
    prediction_id: str
    category: str
    anomaly_score: float
    image_threshold: float | None = None
    pixel_threshold: float | None = None
    is_anomalous: bool | None = None
    calibration_status: Literal["calibrated", "uncalibrated"]
    calibration_method: CalibrationMethod
    post_processing: PostProcessingMethod
    anomalous_pixel_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    connected_components: int | None = Field(default=None, ge=0)
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    patch_grid_width: int = Field(gt=0)
    patch_grid_height: int = Field(gt=0)
    inference_ms: float = Field(ge=0.0)
    device: str
    model_info: ModelInfoPublic
    heatmap: HeatmapPayload | None = None
    post_processed_heatmap: HeatmapPayload | None = None
    binary_mask: MaskPayload | None = None
    post_processed_mask: MaskPayload | None = None

    @model_validator(mode="after")
    def _check_uncalibrated_decision(self) -> "PredictionResponse":
        if self.image_threshold is None and self.is_anomalous is not None:
            raise ValueError("is_anomalous must be None when image_threshold is unavailable")
        return self


class BatchPredictionItem(BaseModel):
    filename: str
    status: Literal["ok", "error"]
    prediction: PredictionResponse | None = None
    error: ErrorResponse | None = None


class BatchPredictionResponse(BaseModel):
    """Schema only — batch execution will be implemented in a later step."""

    total: int = Field(ge=0)
    succeeded: int = Field(ge=0)
    failed: int = Field(ge=0)
    results: list[BatchPredictionItem]
