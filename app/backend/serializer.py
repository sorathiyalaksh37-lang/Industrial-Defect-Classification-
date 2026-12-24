"""Safe serialization from `PatchCoreInferenceResult` to JSON/Pydantic responses.

Does NOT mutate the input `PatchCoreInferenceResult` or its NumPy arrays.
Never exposes local filesystem paths, raw memory-bank tensors, or internal state.
"""

from __future__ import annotations

import base64
import io
import math
import uuid
from typing import Any

import cv2
import numpy as np
import torch
from PIL import Image

from app.backend.inference import PatchCoreInferenceResult
from app.backend.schemas import (
    HeatmapPayload,
    MaskPayload,
    ModelInfoPublic,
    PredictionResponse,
)


class SerializationError(ValueError):
    """Raised when an inference result contains invalid or non-finite values."""


def _to_finite_float(value: Any, name: str) -> float:
    if value is None:
        raise SerializationError(f"Expected finite number for {name!r}, got None")
    if isinstance(value, torch.Tensor):
        if value.numel() != 1:
            raise SerializationError(f"Expected scalar tensor for {name!r}, got shape {tuple(value.shape)}")
        v = float(value.detach().cpu().item())
    elif isinstance(value, (np.floating, np.integer)):
        v = float(value.item())
    else:
        v = float(value)
    if not math.isfinite(v):
        raise SerializationError(f"Non-finite value ({v}) encountered for field {name!r}")
    return v


def _optional_finite_float(value: Any, name: str) -> float | None:
    if value is None:
        return None
    return _to_finite_float(value, name)


def _encode_png_base64(arr_uint8: np.ndarray) -> str:
    img = Image.fromarray(arr_uint8)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def encode_heatmap_png(
    score_map: np.ndarray,
    score_min: float | None = None,
    score_max: float | None = None,
) -> HeatmapPayload:
    """Convert a 2D float anomaly score map into a base64 PNG Jet heatmap.

    Normalizes strictly for visualization while preserving exact original `score_min`
    and `score_max` metadata so numerical range information is never lost.
    """
    arr = np.asarray(score_map, dtype=np.float32)
    if arr.ndim != 2:
        raise SerializationError(f"Heatmap must be 2D, got shape {arr.shape}")
    if not bool(np.isfinite(arr).all()):
        raise SerializationError("Heatmap contains NaN or Inf values.")

    s_min = _to_finite_float(score_min if score_min is not None else arr.min(), "score_min")
    s_max = _to_finite_float(score_max if score_max is not None else arr.max(), "score_max")
    denom = s_max - s_min
    if denom > 1e-12:
        norm = np.clip((arr - s_min) / denom, 0.0, 1.0)
    else:
        norm = np.zeros_like(arr, dtype=np.float32)

    gray_u8 = (norm * 255.0).round().astype(np.uint8)
    bgr = cv2.applyColorMap(gray_u8, cv2.COLORMAP_JET)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    h, w = arr.shape

    return HeatmapPayload(
        mime_type="image/png",
        width=int(w),
        height=int(h),
        data_base64=_encode_png_base64(rgb),
        score_min=s_min,
        score_max=s_max,
        colormap="jet",
    )


def encode_mask_png(mask: np.ndarray) -> MaskPayload:
    """Encode a 2D binary (0/1) mask as a grayscale base64 PNG (0/255)."""
    arr = np.asarray(mask)
    if arr.ndim != 2:
        raise SerializationError(f"Mask must be 2D, got shape {arr.shape}")
    if not bool(np.isfinite(arr).all()):
        raise SerializationError("Mask contains NaN or Inf values.")
    u8 = (arr > 0).astype(np.uint8) * 255
    h, w = u8.shape
    return MaskPayload(
        mime_type="image/png",
        width=int(w),
        height=int(h),
        data_base64=_encode_png_base64(u8),
    )


def _sanitize_model_info(raw_info: dict[str, Any]) -> ModelInfoPublic:
    return ModelInfoPublic(
        backbone=str(raw_info.get("backbone", "wide_resnet50_2")),
        weights=str(raw_info.get("weights", "Wide_ResNet50_2_Weights.IMAGENET1K_V1")),
        feature_layers=[str(x) for x in raw_info.get("feature_layers", ["layer2", "layer3"])],
        feature_dim=int(raw_info.get("feature_dim", 1536)),
        memory_bank_shape=[int(x) for x in raw_info.get("memory_bank_shape", [0, 1536])],
        gaussian_sigma=_to_finite_float(raw_info.get("gaussian_sigma", 4.0), "gaussian_sigma"),
    )


def serialize_prediction_result(
    result: PatchCoreInferenceResult,
    include_heatmaps: bool = True,
    include_masks: bool = True,
    prediction_id: str | None = None,
) -> PredictionResponse:
    """Convert `PatchCoreInferenceResult` into a validated `PredictionResponse`."""
    pred_id = prediction_id or f"pred_{uuid.uuid4().hex[:12]}"
    img_h, img_w = int(result.image_size[0]), int(result.image_size[1])
    grid_h, grid_w = int(result.patch_grid_shape[0]), int(result.patch_grid_shape[1])

    img_thr = _optional_finite_float(result.image_threshold, "image_threshold")
    pix_thr = _optional_finite_float(result.pixel_threshold, "pixel_threshold")
    is_anomalous = None if img_thr is None else bool(result.is_anomalous)

    heatmap_payload = None
    pp_heatmap_payload = None
    if include_heatmaps:
        heatmap_payload = encode_heatmap_png(result.anomaly_map)
        if result.post_processed_map is not None:
            # Use raw map min/max so visual comparison stays on the same scale
            pp_heatmap_payload = encode_heatmap_png(
                result.post_processed_map,
                score_min=heatmap_payload.score_min,
                score_max=heatmap_payload.score_max,
            )

    mask_payload = None
    pp_mask_payload = None
    if include_masks:
        if result.binary_mask is not None:
            mask_payload = encode_mask_png(result.binary_mask)
        if result.post_processed_mask is not None:
            pp_mask_payload = encode_mask_png(result.post_processed_mask)

    return PredictionResponse(
        prediction_id=pred_id,
        category=str(result.category),
        anomaly_score=_to_finite_float(result.anomaly_score, "anomaly_score"),
        image_threshold=img_thr,
        pixel_threshold=pix_thr,
        is_anomalous=is_anomalous,
        calibration_status=result.calibration_status,  # type: ignore[arg-type]
        calibration_method=result.calibration_method,  # type: ignore[arg-type]
        post_processing=result.post_processing,  # type: ignore[arg-type]
        anomalous_pixel_pct=_optional_finite_float(result.anomalous_pixel_pct, "anomalous_pixel_pct"),
        connected_components=int(result.connected_components) if result.connected_components is not None else None,
        image_width=img_w,
        image_height=img_h,
        patch_grid_width=grid_w,
        patch_grid_height=grid_h,
        inference_ms=_to_finite_float(result.inference_ms, "inference_ms"),
        device=str(result.device),
        model_info=_sanitize_model_info(result.model_info),
        heatmap=heatmap_payload,
        post_processed_heatmap=pp_heatmap_payload,
        binary_mask=mask_payload,
        post_processed_mask=pp_mask_payload,
    )


def serialize_prediction_dict(
    result: PatchCoreInferenceResult,
    include_heatmaps: bool = True,
    include_masks: bool = True,
    prediction_id: str | None = None,
) -> dict[str, Any]:
    """Return a JSON-serializable dictionary representation."""
    model = serialize_prediction_result(
        result,
        include_heatmaps=include_heatmaps,
        include_masks=include_masks,
        prediction_id=prediction_id,
    )
    return model.model_dump(mode="json")
