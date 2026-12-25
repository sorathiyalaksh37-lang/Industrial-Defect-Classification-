"""API tests for POST /predict/batch (Phase 5 – Step 5.11, synthetic images only)."""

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
from app.backend.schemas import BatchPredictionResponse, ErrorResponse


def _png_bytes(size=(128, 128), color=(120, 140, 160), fmt="PNG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format=fmt)
    return buf.getvalue()


def _synthetic_result(category="bottle", score=2.1, calibrated=True) -> PatchCoreInferenceResult:
    rng = np.random.default_rng(11)
    amap = rng.uniform(0.5, 2.8, size=(384, 384)).astype(np.float32)
    pmap = rng.uniform(0.5, 2.8, size=(48, 48)).astype(np.float32)
    return PatchCoreInferenceResult(
        category=category,
        anomaly_score=score,
        image_threshold=1.90 if calibrated else None,
        pixel_threshold=1.50 if calibrated else None,
        is_anomalous=bool(score > 1.90) if calibrated else None,
        calibration_method="global_pooled_p99",
        calibration_status="calibrated" if calibrated else "uncalibrated",
        post_processing="none",
        patch_grid_shape=(48, 48),
        image_size=(384, 384),
        patch_anomaly_map=pmap,
        anomaly_map=amap,
        binary_mask=(amap > 1.5).astype(np.uint8) if calibrated else None,
        post_processed_map=None,
        post_processed_mask=None,
        anomalous_pixel_pct=3.5 if calibrated else None,
        connected_components=1 if calibrated else None,
        inference_ms=59.0,
        device="mps",
        model_info={
            "backbone": "wide_resnet50_2",
            "weights": "Wide_ResNet50_2_Weights.IMAGENET1K_V1",
            "feature_layers": ["layer2", "layer3"],
            "feature_dim": 1536,
            "memory_bank_shape": [3848, 1536],
            "gaussian_sigma": 4.0,
            "image_threshold_source": "/internal/hidden/path.json",
        },
    )


def _mocked_app(side_effect=None, settings=None):
    cfg = settings or BackendSettings.from_env({})
    eng = MagicMock()
    if side_effect is not None:
        eng.predict_bytes.side_effect = side_effect
    else:
        eng.predict_bytes.side_effect = lambda data, category, filename=None, **kw: _synthetic_result(
            category=category, score=1.5 + (len(filename or "") * 0.1)
        )
    return create_app(settings=cfg, inference_engine=eng), eng


def test_batch_success_order_and_png_decode():
    app, eng = _mocked_app()
    files = [
        ("files", ("first.png", _png_bytes(color=(10, 20, 30)), "image/png")),
        ("files", ("second_img.png", _png_bytes(color=(40, 50, 60)), "image/png")),
        ("files", ("third.jpg", _png_bytes(color=(70, 80, 90), fmt="JPEG"), "image/jpeg")),
    ]
    with TestClient(app) as client:
        resp = client.post("/predict/batch", data={"category": "bottle"}, files=files)
    assert resp.status_code == 200
    text = resp.text
    parsed = BatchPredictionResponse.model_validate(json.loads(text))
    assert parsed.total == 3 and parsed.succeeded == 3 and parsed.failed == 0
    assert [r.filename for r in parsed.results] == ["first.png", "second_img.png", "third.jpg"]
    assert all(r.status == "ok" and r.prediction is not None for r in parsed.results)
    # Verify base64 heatmap decode
    raw_png = base64.b64decode(parsed.results[0].prediction.heatmap.data_base64)
    with Image.open(io.BytesIO(raw_png)) as im:
        assert im.size == (384, 384) and im.mode == "RGB"
    # Verify no internal path leaked
    assert "/internal/hidden/path.json" not in text
    assert eng.predict_bytes.call_count == 3


def test_batch_rejects_empty_invalid_category_and_oversized_batch():
    cfg = BackendSettings(max_batch_size=2)
    app, eng = _mocked_app(settings=cfg)
    with TestClient(app) as client:
        # Missing files list
        r0 = client.post("/predict/batch", data={"category": "bottle"})
        assert r0.status_code == 422

        # Exceeds max_batch_size=2
        three = [
            ("files", (f"img{i}.png", _png_bytes(), "image/png"))
            for i in range(3)
        ]
        r_big = client.post("/predict/batch", data={"category": "bottle"}, files=three)
        assert r_big.status_code == 400
        assert ErrorResponse.model_validate(r_big.json()).error_code == "INFERENCE_ERROR"

        # Unsupported category
        r_cat = client.post(
            "/predict/batch",
            data={"category": "nonexistent"},
            files=[("files", ("a.png", _png_bytes(), "image/png"))],
        )
        assert r_cat.status_code == 400
        assert ErrorResponse.model_validate(r_cat.json()).error_code == "INFERENCE_ERROR"
    assert eng.predict_bytes.call_count == 0


def test_batch_per_image_error_isolation_preserves_valid_results():
    cfg = BackendSettings(max_upload_size_mb=0.005)  # ~5 KB

    def _se(data, category, filename=None, **kw):
        preprocess_image_bytes(data, filename=filename, settings=cfg)
        if filename == "fail_infer.png":
            raise InferenceError("Simulated error")
        return _synthetic_result(category=category)

    app, _ = _mocked_app(side_effect=_se, settings=cfg)
    rng = np.random.default_rng(3)
    big_buf = io.BytesIO()
    Image.fromarray(rng.integers(0, 256, size=(200, 200, 3), dtype=np.uint8)).save(big_buf, format="PNG")

    files = [
        ("files", ("good.png", _png_bytes(), "image/png")),
        ("files", ("empty.png", b"", "image/png")),
        ("files", ("spoof.png", _png_bytes(fmt="WEBP"), "image/png")),
        ("files", ("corrupt.png", b"not-an-image", "image/png")),
        ("files", ("oversized.png", big_buf.getvalue(), "image/png")),
        ("files", ("fail_infer.png", _png_bytes(), "image/png")),
    ]
    with TestClient(app) as client:
        resp = client.post("/predict/batch", data={"category": "bottle"}, files=files)
    assert resp.status_code == 200
    parsed = BatchPredictionResponse.model_validate(resp.json())
    assert parsed.total == 6 and parsed.succeeded == 1 and parsed.failed == 5
    assert parsed.results[0].filename == "good.png" and parsed.results[0].status == "ok"
    assert [r.error.error_code for r in parsed.results[1:]] == [
        "INVALID_IMAGE",
        "INVALID_IMAGE",
        "INVALID_IMAGE",
        "INVALID_IMAGE",
        "INFERENCE_ERROR",
    ]


def test_batch_omitting_heatmaps_and_masks_reduces_payload():
    app, _ = _mocked_app()
    files = [("files", ("a.png", _png_bytes(), "image/png")), ("files", ("b.png", _png_bytes(), "image/png"))]
    with TestClient(app) as client:
        r_full = client.post(
            "/predict/batch",
            data={"category": "bottle", "include_heatmaps": "true", "include_masks": "true"},
            files=files,
        )
        r_slim = client.post(
            "/predict/batch",
            data={"category": "bottle", "include_heatmaps": "false", "include_masks": "false"},
            files=files,
        )
    assert r_full.status_code == 200 and r_slim.status_code == 200
    p_slim = BatchPredictionResponse.model_validate(r_slim.json())
    assert all(it.prediction.heatmap is None and it.prediction.binary_mask is None for it in p_slim.results)
    assert len(r_slim.content) < len(r_full.content)


def test_batch_uncalibrated_returns_null_decision():
    app, _ = _mocked_app(side_effect=lambda data, category, **kw: _synthetic_result(category=category, calibrated=False))
    with TestClient(app) as client:
        resp = client.post(
            "/predict/batch",
            data={"category": "bottle"},
            files=[("files", ("a.png", _png_bytes(), "image/png"))],
        )
    parsed = BatchPredictionResponse.model_validate(resp.json())
    assert parsed.results[0].prediction.is_anomalous is None
    assert parsed.results[0].prediction.image_threshold is None


def test_real_synthetic_end_to_end_batch_lazy_loading_and_cache_reuse():
    """Real synthetic end-to-end batch test: single backbone load & single-category bank reuse."""
    app = create_app(BackendSettings.from_env({}))
    files = [
        ("files", ("syn1.png", _png_bytes((384, 384), (100, 120, 140)), "image/png")),
        ("files", ("syn2.png", _png_bytes((384, 384), (130, 150, 170)), "image/png")),
    ]
    with TestClient(app) as client:
        resp = client.post(
            "/predict/batch",
            data={"category": "bottle", "calibration_method": "robust_med_2mad", "include_heatmaps": "false", "include_masks": "false"},
            files=files,
        )
        assert resp.status_code == 200
        parsed = BatchPredictionResponse.model_validate(resp.json())
        assert parsed.total == 2 and parsed.succeeded == 2 and parsed.failed == 0
        assert app.state.model_manager.load_count == 1
        assert app.state.memory_bank_manager.get_cache_info()["cached_categories"] == ["bottle"]
        assert app.state.memory_bank_manager.get_load_count("bottle") == 1
