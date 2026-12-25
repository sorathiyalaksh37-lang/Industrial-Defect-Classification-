"""API tests for POST /predict (Phase 5 – Step 5.10, synthetic images only)."""

from __future__ import annotations

import base64
import io
import json
from unittest.mock import MagicMock

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.backend.config import BackendSettings
from app.backend.inference import InferenceError, PatchCoreInferenceResult
from app.backend.main import create_app
from app.backend.preprocessing import preprocess_image_bytes
from app.backend.schemas import ErrorResponse, PredictionResponse


def _png_bytes(size=(128, 128), color=(120, 140, 160), fmt="PNG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format=fmt)
    return buf.getvalue()


def _synthetic_result(category="bottle", calibrated=True, with_pp=False) -> PatchCoreInferenceResult:
    rng = np.random.default_rng(7)
    amap = rng.uniform(0.5, 2.8, size=(384, 384)).astype(np.float32)
    pmap = rng.uniform(0.5, 2.8, size=(48, 48)).astype(np.float32)
    return PatchCoreInferenceResult(
        category=category,
        anomaly_score=2.42,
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
        binary_mask=(amap > 1.5).astype(np.uint8) if calibrated else None,
        post_processed_map=(amap * (amap > 1.5)).astype(np.float32) if with_pp else None,
        post_processed_mask=(amap > 1.5).astype(np.uint8) if with_pp else None,
        anomalous_pixel_pct=4.5 if calibrated else None,
        connected_components=2 if calibrated else None,
        inference_ms=61.5,
        device="mps",
        model_info={
            "backbone": "wide_resnet50_2",
            "weights": "Wide_ResNet50_2_Weights.IMAGENET1K_V1",
            "feature_layers": ["layer2", "layer3"],
            "feature_dim": 1536,
            "memory_bank_shape": [3848, 1536],
            "gaussian_sigma": 4.0,
            "image_threshold_source": "/internal/secret/path.json",
        },
    )


def _mocked_app(result=None, side_effect=None, settings=None):
    cfg = settings or BackendSettings.from_env({})
    eng = MagicMock()
    if side_effect is not None:
        eng.predict_bytes.side_effect = side_effect
    else:
        eng.predict_bytes.return_value = result or _synthetic_result()
    return create_app(settings=cfg, inference_engine=eng), eng


def test_predict_success_validates_schema_and_decodes_png():
    app, _ = _mocked_app(result=_synthetic_result(calibrated=True, with_pp=True))
    with TestClient(app) as client:
        resp = client.post(
            "/predict",
            data={"category": "bottle", "calibration_method": "global_pooled_p99", "post_processing": "cc_min64"},
            files={"file": ("sample.png", _png_bytes(), "image/png")},
        )
    assert resp.status_code == 200
    text = resp.text
    parsed = PredictionResponse.model_validate(json.loads(text))
    assert parsed.category == "bottle"
    assert parsed.calibration_status == "calibrated"
    assert parsed.heatmap is not None and parsed.post_processed_heatmap is not None
    raw_png = base64.b64decode(parsed.heatmap.data_base64)
    with Image.open(io.BytesIO(raw_png)) as im:
        assert im.size == (384, 384) and im.mode == "RGB"
    assert "/internal/secret/path.json" not in text
    assert "image_threshold_source" not in text


def test_predict_uncalibrated_keeps_null_decision():
    app, _ = _mocked_app(result=_synthetic_result(calibrated=False))
    with TestClient(app) as client:
        resp = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("sample.png", _png_bytes(), "image/png")},
        )
    assert resp.status_code == 200
    parsed = PredictionResponse.model_validate(resp.json())
    assert parsed.calibration_status == "uncalibrated"
    assert parsed.image_threshold is None
    assert parsed.pixel_threshold is None
    assert parsed.is_anomalous is None


def test_predict_rejects_invalid_category_and_methods():
    app, eng = _mocked_app()
    with TestClient(app) as client:
        r1 = client.post(
            "/predict",
            data={"category": "unknown_item"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        )
        assert r1.status_code == 400
        assert ErrorResponse.model_validate(r1.json()).error_code == "INFERENCE_ERROR"

        r2 = client.post(
            "/predict",
            data={"category": "bottle", "calibration_method": "bad_method"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        )
        assert r2.status_code == 400
        assert ErrorResponse.model_validate(r2.json()).error_code == "INVALID_CALIBRATION"

        r3 = client.post(
            "/predict",
            data={"category": "bottle", "post_processing": "bad_pp"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        )
        assert r3.status_code == 400
        assert ErrorResponse.model_validate(r3.json()).error_code == "INFERENCE_ERROR"
    assert eng.predict_bytes.call_count == 0


def test_predict_rejects_missing_empty_oversized_format_and_corrupted():
    cfg = BackendSettings(max_upload_size_mb=0.005)  # ~5 KB
    app, _ = _mocked_app(
        side_effect=lambda data, category, filename=None, **kw: preprocess_image_bytes(
            data, filename=filename, settings=cfg
        ),
        settings=cfg,
    )
    with TestClient(app) as client:
        # Missing file
        r_miss = client.post("/predict", data={"category": "bottle"})
        assert r_miss.status_code == 422

        # Empty upload
        r_empty = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("empty.png", b"", "image/png")},
        )
        assert r_empty.status_code == 400
        assert ErrorResponse.model_validate(r_empty.json()).error_code == "INVALID_IMAGE"

        # Oversized upload
        rng = np.random.default_rng(1)
        big_buf = io.BytesIO()
        Image.fromarray(rng.integers(0, 256, size=(200, 200, 3), dtype=np.uint8)).save(big_buf, format="PNG")
        r_big = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("big.png", big_buf.getvalue(), "image/png")},
        )
        assert r_big.status_code == 400
        assert ErrorResponse.model_validate(r_big.json()).error_code == "INVALID_IMAGE"

        # Unsupported spoofed format (WEBP disguised as .png)
        r_fmt = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("spoof.png", _png_bytes(fmt="WEBP"), "image/png")},
        )
        assert r_fmt.status_code == 400
        assert ErrorResponse.model_validate(r_fmt.json()).error_code == "INVALID_IMAGE"

        # Corrupted bytes
        r_bad = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("bad.png", b"not-a-valid-png", "image/png")},
        )
        assert r_bad.status_code == 400
        assert ErrorResponse.model_validate(r_bad.json()).error_code == "INVALID_IMAGE"


def test_predict_handles_inference_failure_as_error_response():
    app, _ = _mocked_app(side_effect=InferenceError("Simulated failure"))
    with TestClient(app) as client:
        resp = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("sample.png", _png_bytes(), "image/png")},
        )
    assert resp.status_code == 400
    assert ErrorResponse.model_validate(resp.json()).error_code == "INFERENCE_ERROR"


def test_real_synthetic_end_to_end_lazy_loading_and_reuse():
    """Real synthetic end-to-end test: verifies single-bank load & backbone reuse."""
    app = create_app(BackendSettings.from_env({}))
    with TestClient(app) as client:
        # Before prediction: nothing loaded
        assert app.state.model_manager.is_loaded is False
        assert app.state.memory_bank_manager.get_cache_info()["cached_count"] == 0

        r1 = client.post(
            "/predict",
            data={"category": "bottle", "calibration_method": "robust_med_2mad"},
            files={"file": ("syn1.png", _png_bytes((384, 384), (100, 120, 140)), "image/png")},
        )
        assert r1.status_code == 200
        p1 = PredictionResponse.model_validate(r1.json())
        assert p1.category == "bottle"
        assert p1.calibration_method == "robust_med_2mad"
        assert app.state.model_manager.load_count == 1
        assert app.state.memory_bank_manager.get_cache_info()["cached_categories"] == ["bottle"]

        # Second request reuses backbone and cached bottle bank
        r2 = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("syn2.png", _png_bytes((384, 384), (120, 140, 160)), "image/png")},
        )
        assert r2.status_code == 200
        assert app.state.model_manager.load_count == 1
        assert app.state.memory_bank_manager.get_load_count("bottle") == 1
