"""Unit tests for app/backend/schemas.py and app/backend/serializer.py (synthetic only)."""

import base64
import io
import json
import numpy as np
import pytest
from PIL import Image

from app.backend.inference import PatchCoreInferenceResult
from app.backend.schemas import ErrorResponse, PredictionResponse
from app.backend.serializer import SerializationError, serialize_prediction_dict, serialize_prediction_result


def _make_synthetic_result(
    calibrated: bool = True,
    with_pp: bool = False,
    anomaly_score: float = 2.45,
) -> PatchCoreInferenceResult:
    rng = np.random.default_rng(42)
    amap = rng.uniform(0.5, 3.0, size=(384, 384)).astype(np.float32)
    pmap = rng.uniform(0.5, 3.0, size=(48, 48)).astype(np.float32)
    bmask = (amap > 1.8).astype(np.uint8) if calibrated else None
    pp_mask = np.zeros_like(amap, dtype=np.uint8) if with_pp else None
    pp_map = np.zeros_like(amap, dtype=np.float32) if with_pp else None
    if pp_mask is not None and pp_map is not None:
        pp_mask[100:120, 100:120] = 1
        pp_map[100:120, 100:120] = amap[100:120, 100:120]

    return PatchCoreInferenceResult(
        category="bottle",
        anomaly_score=anomaly_score,
        image_threshold=1.90 if calibrated else None,
        pixel_threshold=1.50 if calibrated else None,
        is_anomalous=True if calibrated else None,
        calibration_method="global_pooled_p99",
        calibration_status="calibrated" if calibrated else "uncalibrated",
        post_processing="cc_min64" if with_pp else "none",
        patch_grid_shape=(48, 48),
        image_size=(384, 384),
        patch_anomaly_map=pmap,
        anomaly_map=amap,
        binary_mask=bmask,
        post_processed_map=pp_map,
        post_processed_mask=pp_mask,
        anomalous_pixel_pct=2.5 if calibrated else None,
        connected_components=1 if calibrated else None,
        inference_ms=63.2,
        device="mps",
        model_info={
            "backbone": "wide_resnet50_2",
            "weights": "Wide_ResNet50_2_Weights.IMAGENET1K_V1",
            "feature_layers": ["layer2", "layer3"],
            "feature_dim": 1536,
            "memory_bank_shape": [3848, 1536],
            "gaussian_sigma": 4.0,
            "image_threshold_source": "/secret/local/path/validation_thresholds.json",
        },
    )


def test_serialize_and_json_roundtrip():
    res = _make_synthetic_result(calibrated=True, with_pp=True)
    payload = serialize_prediction_dict(res, prediction_id="pred_test01")
    text = json.dumps(payload)
    decoded = json.loads(text)
    validated = PredictionResponse.model_validate(decoded)

    assert validated.prediction_id == "pred_test01"
    assert validated.image_width == 384 and validated.image_height == 384
    assert validated.patch_grid_width == 48 and validated.patch_grid_height == 48
    assert validated.heatmap is not None and validated.post_processed_heatmap is not None
    # Verify base64 PNG decodes to 384x384 RGB image
    raw_png = base64.b64decode(validated.heatmap.data_base64)
    with Image.open(io.BytesIO(raw_png)) as im:
        assert im.size == (384, 384)
        assert im.mode == "RGB"
    # Verify internal local paths are NEVER exposed
    assert "/secret/local/path" not in text
    assert "image_threshold_source" not in text


def test_uncalibrated_result_keeps_null_decision():
    res = _make_synthetic_result(calibrated=False, with_pp=False)
    out = serialize_prediction_result(res)
    assert out.calibration_status == "uncalibrated"
    assert out.image_threshold is None
    assert out.pixel_threshold is None
    assert out.is_anomalous is None
    assert out.binary_mask is None


def test_rejects_nan_and_inf():
    res_nan = _make_synthetic_result(anomaly_score=float("nan"))
    with pytest.raises(SerializationError, match="Non-finite"):
        serialize_prediction_result(res_nan)

    res_inf = _make_synthetic_result()
    res_inf.anomaly_map[0, 0] = np.inf
    with pytest.raises(SerializationError, match="NaN or Inf"):
        serialize_prediction_result(res_inf)


def test_error_response_schema():
    err = ErrorResponse(error_code="INVALID_CATEGORY", message="Unknown category", request_id="req_1")
    assert err.model_dump()["error_code"] == "INVALID_CATEGORY"
