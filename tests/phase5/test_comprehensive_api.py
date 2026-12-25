"""Comprehensive API validation, security, and reliability tests (Phase 5 – Step 5.12)."""

from __future__ import annotations

import io
from unittest.mock import MagicMock

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.backend.config import BackendSettings
from app.backend.inference import PatchCoreInferenceResult
from app.backend.main import create_app
from app.backend.memory_bank_manager import MemoryBankError
from app.backend.model_manager import ModelManagerError
from app.backend.preprocessing import MAX_IMAGE_PIXELS_SAFE, OversizedImageError, preprocess_image_bytes
from app.backend.routes.predictions import _safe_filename
from app.backend.schemas import BatchPredictionResponse, ErrorResponse, HealthResponse, PredictionResponse


def _png_bytes(size=(128, 128), color=(100, 120, 140), fmt="PNG") -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format=fmt)
    return buf.getvalue()


def _synthetic_result(category: str = "bottle") -> PatchCoreInferenceResult:
    rng = np.random.default_rng(42)
    amap = rng.uniform(0.5, 2.5, size=(384, 384)).astype(np.float32)
    pmap = rng.uniform(0.5, 2.5, size=(48, 48)).astype(np.float32)
    return PatchCoreInferenceResult(
        category=category,
        anomaly_score=2.2,
        image_threshold=1.9,
        pixel_threshold=1.5,
        is_anomalous=True,
        calibration_method="global_pooled_p99",
        calibration_status="calibrated",
        post_processing="none",
        patch_grid_shape=(48, 48),
        image_size=(384, 384),
        patch_anomaly_map=pmap,
        anomaly_map=amap,
        binary_mask=(amap > 1.5).astype(np.uint8),
        post_processed_map=None,
        post_processed_mask=None,
        anomalous_pixel_pct=3.0,
        connected_components=1,
        inference_ms=55.0,
        device="mps",
        model_info={
            "backbone": "wide_resnet50_2",
            "weights": "Wide_ResNet50_2_Weights.IMAGENET1K_V1",
            "feature_layers": ["layer2", "layer3"],
            "feature_dim": 1536,
            "memory_bank_shape": [3848, 1536],
            "gaussian_sigma": 4.0,
            "image_threshold_source": "/Users/private/secret/thresholds.json",
        },
    )


def test_filename_traversal_sanitization_posix_and_windows():
    assert _safe_filename("../../etc/passwd.png", 0) == "passwd.png"
    assert _safe_filename(r"..\..\windows\system32\evil.png", 1) == "evil.png"
    assert _safe_filename("", 2) == "image_2"
    assert _safe_filename(None, 3) == "image_3"


def test_batch_sanitizes_traversal_filenames():
    eng = MagicMock()
    eng.predict_bytes.return_value = _synthetic_result()
    app = create_app(inference_engine=eng)
    files = [
        ("files", ("../../secret.png", _png_bytes(), "image/png")),
        ("files", (r"..\..\win\bad.png", _png_bytes(), "image/png")),
    ]
    with TestClient(app) as client:
        resp = client.post(
            "/predict/batch",
            data={"category": "bottle", "include_heatmaps": "false", "include_masks": "false"},
            files=files,
        )
    assert resp.status_code == 200
    parsed = BatchPredictionResponse.model_validate(resp.json())
    assert [r.filename for r in parsed.results] == ["secret.png", "bad.png"]


def test_model_and_memory_bank_failures_return_safe_503_no_leakage():
    eng_model = MagicMock()
    eng_model.predict_bytes.side_effect = ModelManagerError("/Users/private/weights.pth missing")
    app_m = create_app(inference_engine=eng_model)
    with TestClient(app_m) as client:
        r = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
            headers={"X-Request-ID": "req_mfail"},
        )
    assert r.status_code == 503
    err = ErrorResponse.model_validate(r.json())
    assert err.error_code == "MODEL_UNAVAILABLE"
    assert err.request_id == "req_mfail"
    assert "/Users/private" not in r.text
    assert "Traceback" not in r.text

    eng_bank = MagicMock()
    eng_bank.predict_bytes.side_effect = MemoryBankError("/Users/private/memory_bank.npy corrupt")
    app_b = create_app(inference_engine=eng_bank)
    with TestClient(app_b) as client:
        r2 = client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        )
    assert r2.status_code == 503
    assert ErrorResponse.model_validate(r2.json()).error_code == "MEMORY_BANK_UNAVAILABLE"
    assert "/Users/private" not in r2.text


def test_invalid_requests_do_not_trigger_model_loading():
    app = create_app(BackendSettings.from_env({}))
    with TestClient(app) as client:
        # Health check
        assert client.get("/health").status_code == 200
        # Invalid category
        assert client.post(
            "/predict",
            data={"category": "invalid"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        ).status_code == 400
        # Invalid calibration
        assert client.post(
            "/predict",
            data={"category": "bottle", "calibration_method": "bogus"},
            files={"file": ("a.png", _png_bytes(), "image/png")},
        ).status_code == 400
        # Empty upload
        assert client.post(
            "/predict",
            data={"category": "bottle"},
            files={"file": ("empty.png", b"", "image/png")},
        ).status_code == 400
        assert app.state.model_manager.is_loaded is False
        assert app.state.model_manager.load_count == 0
        assert app.state.memory_bank_manager.get_cache_info()["cached_count"] == 0


def test_40mp_pixel_limit_guard_rejects_huge_dimensions(monkeypatch):
    # Test guard with a lowered threshold so we don't allocate a real 40MP image in RAM
    monkeypatch.setattr("app.backend.preprocessing.MAX_IMAGE_PIXELS_SAFE", 10_000)
    huge_bytes = _png_bytes(size=(120, 120))  # 14,400 px > 10,000 px
    with pytest.raises(OversizedImageError, match="safety limit"):
        preprocess_image_bytes(huge_bytes, filename="huge.png", settings=BackendSettings.from_env({}))
    # Sanity check real production constant is 40 MP
    assert MAX_IMAGE_PIXELS_SAFE == 40_000_000


def test_unexpected_extra_form_fields_handled_safely():
    eng = MagicMock()
    eng.predict_bytes.return_value = _synthetic_result()
    app = create_app(inference_engine=eng)
    with TestClient(app) as client:
        r = client.post(
            "/predict",
            data={"category": "bottle", "unexpected_field": "ignored"},
            files={"file": ("ok.png", _png_bytes(), "image/png")},
        )
    assert r.status_code == 200
    assert PredictionResponse.model_validate(r.json()).category == "bottle"


def test_real_sequential_mps_and_all_three_calibrations():
    """Real synthetic end-to-end test: all 3 calibrations + repeated MPS calls reuse model & bank."""
    app = create_app(BackendSettings.from_env({}))
    raw_img = _png_bytes((384, 384), (110, 120, 130))
    with TestClient(app) as client:
        for method in ("global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"):
            r = client.post(
                "/predict",
                data={
                    "category": "bottle",
                    "calibration_method": method,
                    "post_processing": "cc_min64" if method == "robust_med_2mad" else "none",
                    "include_heatmaps": "false",
                    "include_masks": "false",
                },
                files={"file": ("syn.png", raw_img, "image/png")},
            )
            assert r.status_code == 200
            p = PredictionResponse.model_validate(r.json())
            assert p.calibration_method == method
            assert p.calibration_status == "calibrated"
            assert p.image_threshold is not None and p.pixel_threshold is not None
            assert p.device in {"cuda", "mps", "cpu"}

        h = HealthResponse.model_validate(client.get("/health").json())
        assert h.backbone_loaded is True
        assert h.cached_memory_banks == 1
        assert app.state.model_manager.load_count == 1
        assert app.state.memory_bank_manager.get_load_count("bottle") == 1
