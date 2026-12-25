"""Single-image (`POST /predict`) and batch (`POST /predict/batch`) prediction endpoints."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, Request, UploadFile

from app.backend.config import (
    SUPPORTED_CALIBRATION_METHODS,
    SUPPORTED_POST_PROCESSING_METHODS,
)
from app.backend.inference import CalibrationLookupError, InferenceError
from app.backend.memory_bank_manager import MemoryBankError
from app.backend.model_manager import ModelManagerError
from app.backend.preprocessing import (
    EmptyImageError,
    ImagePreprocessingError,
    OversizedImageError,
)
from app.backend.schemas import (
    BatchPredictionItem,
    BatchPredictionResponse,
    ErrorResponse,
    PredictionResponse,
)
from app.backend.serializer import SerializationError, serialize_prediction_result

router = APIRouter(tags=["predictions"])

_READ_CHUNK_BYTES = 1024 * 1024  # 1 MiB


def _safe_filename(raw_name: str | None, fallback_index: int) -> str:
    if not raw_name:
        return f"image_{fallback_index}"
    # Normalize both POSIX and Windows separators to prevent traversal names
    normalized = raw_name.replace("\\", "/")
    return Path(normalized).name or f"image_{fallback_index}"


def _validate_prediction_params(
    settings,
    category: str,
    calibration_method: str | None,
    post_processing: str | None,
) -> tuple[str, str, str]:
    cat = category.strip()
    if cat not in settings.supported_categories:
        raise InferenceError(f"Unsupported category {cat!r}.")

    cal = (
        calibration_method.strip()
        if calibration_method is not None and calibration_method.strip() != ""
        else settings.default_calibration_method
    )
    if cal not in SUPPORTED_CALIBRATION_METHODS:
        raise CalibrationLookupError(f"Unsupported calibration method {cal!r}.")

    pp = (
        post_processing.strip()
        if post_processing is not None and post_processing.strip() != ""
        else settings.default_post_processing
    )
    if pp not in SUPPORTED_POST_PROCESSING_METHODS:
        raise InferenceError(f"Unsupported post-processing method {pp!r}.")

    return cat, cal, pp


async def _read_upload_bounded(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an UploadFile up to `max_bytes` without buffering arbitrarily large payloads."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise OversizedImageError(
                f"Upload exceeds maximum allowed size of {max_bytes:,} bytes."
            )
        chunks.append(chunk)
    if total == 0:
        raise EmptyImageError("Uploaded image file is empty.")
    return b"".join(chunks)


@router.post(
    "/predict",
    response_model=PredictionResponse,
    summary="Run single-image PatchCore anomaly detection and localization",
)
async def predict_single_image(
    request: Request,
    category: str = Form(..., description="MVTec AD category name (1 of 15 supported)."),
    file: UploadFile = File(..., description="Industrial product/texture image file."),
    calibration_method: str | None = Form(
        default=None,
        description="Optional calibration strategy: global_pooled_p99 | img_bal_p99_cov95 | robust_med_2mad",
    ),
    post_processing: str | None = Form(
        default=None,
        description="Optional post-processing: none | cc_min64",
    ),
    include_heatmaps: bool = Form(default=True),
    include_masks: bool = Form(default=True),
) -> PredictionResponse:
    settings = request.app.state.settings
    engine = request.app.state.inference_engine

    try:
        cat, cal, pp = _validate_prediction_params(
            settings, category, calibration_method, post_processing
        )
        image_bytes = await _read_upload_bounded(file, settings.max_upload_size_bytes)

        result = engine.predict_bytes(
            data=image_bytes,
            category=cat,
            filename=file.filename,
            calibration_method=cal,  # type: ignore[arg-type]
            post_processing=pp,  # type: ignore[arg-type]
        )
        return serialize_prediction_result(
            result,
            include_heatmaps=include_heatmaps,
            include_masks=include_masks,
        )
    finally:
        await file.close()


@router.post(
    "/predict/batch",
    response_model=BatchPredictionResponse,
    summary="Run sequential batch PatchCore anomaly detection on multiple images",
)
async def predict_batch_images(
    request: Request,
    category: str = Form(..., description="Shared MVTec AD category for all images in the batch."),
    files: list[UploadFile] = File(..., description="One or more industrial image files."),
    calibration_method: str | None = Form(
        default=None,
        description="Optional calibration strategy: global_pooled_p99 | img_bal_p99_cov95 | robust_med_2mad",
    ),
    post_processing: str | None = Form(
        default=None,
        description="Optional post-processing: none | cc_min64",
    ),
    include_heatmaps: bool = Form(default=True),
    include_masks: bool = Form(default=True),
) -> BatchPredictionResponse:
    settings = request.app.state.settings
    engine = request.app.state.inference_engine
    req_id = request.headers.get("X-Request-ID") or f"req_{uuid.uuid4().hex[:12]}"

    try:
        # Validate shared request parameters & batch bounds before any inference
        if not files:
            raise InferenceError("At least one image file must be uploaded.")
        if len(files) > settings.max_batch_size:
            raise InferenceError(
                f"Batch size ({len(files)}) exceeds maximum allowed ({settings.max_batch_size})."
            )
        cat, cal, pp = _validate_prediction_params(
            settings, category, calibration_method, post_processing
        )

        # Sequential MPS-safe per-image processing with isolated per-item errors
        items: list[BatchPredictionItem] = []
        succeeded = 0
        failed = 0

        for idx, upload in enumerate(files):
            safe_name = _safe_filename(upload.filename, idx)
            try:
                image_bytes = await _read_upload_bounded(upload, settings.max_upload_size_bytes)
                result = engine.predict_bytes(
                    data=image_bytes,
                    category=cat,
                    filename=safe_name,
                    calibration_method=cal,  # type: ignore[arg-type]
                    post_processing=pp,  # type: ignore[arg-type]
                )
                serialized = serialize_prediction_result(
                    result,
                    include_heatmaps=include_heatmaps,
                    include_masks=include_masks,
                )
                items.append(
                    BatchPredictionItem(
                        filename=safe_name,
                        status="ok",
                        prediction=serialized,
                        error=None,
                    )
                )
                succeeded += 1
            except ImagePreprocessingError:
                items.append(
                    BatchPredictionItem(
                        filename=safe_name,
                        status="error",
                        prediction=None,
                        error=ErrorResponse(
                            error_code="INVALID_IMAGE",
                            message="Uploaded image failed validation.",
                            request_id=req_id,
                        ),
                    )
                )
                failed += 1
            except (InferenceError, CalibrationLookupError):
                items.append(
                    BatchPredictionItem(
                        filename=safe_name,
                        status="error",
                        prediction=None,
                        error=ErrorResponse(
                            error_code="INFERENCE_ERROR",
                            message="Inference failed for this image.",
                            request_id=req_id,
                        ),
                    )
                )
                failed += 1
            except (MemoryBankError, ModelManagerError):
                items.append(
                    BatchPredictionItem(
                        filename=safe_name,
                        status="error",
                        prediction=None,
                        error=ErrorResponse(
                            error_code="MODEL_UNAVAILABLE",
                            message="Model or memory bank unavailable.",
                            request_id=req_id,
                        ),
                    )
                )
                failed += 1
            except SerializationError:
                items.append(
                    BatchPredictionItem(
                        filename=safe_name,
                        status="error",
                        prediction=None,
                        error=ErrorResponse(
                            error_code="SERIALIZATION_ERROR",
                            message="Failed to serialize prediction result.",
                            request_id=req_id,
                        ),
                    )
                )
                failed += 1

        return BatchPredictionResponse(
            total=len(files),
            succeeded=succeeded,
            failed=failed,
            results=items,
        )
    finally:
        # Ensure every uploaded file handle is closed even on early validation error
        for upload in files:
            await upload.close()
