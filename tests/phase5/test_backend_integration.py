"""Backend integration, CORS, CPU fallback, and cache-reuse tests (Phase 5 – Step 5.13)."""

from __future__ import annotations

import io
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from pydantic import ValidationError

from app.backend.config import BackendSettings
from app.backend.main import create_app
from app.backend.schemas import BatchPredictionResponse, HealthResponse, PredictionResponse


def _png_bytes(size=(384, 384), color=(110, 120, 130)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def test_cors_disabled_by_default_and_wildcard_rejected():
    # Default: no CORS headers emitted
    app_default = create_app(BackendSettings.from_env({}))
    with TestClient(app_default) as client:
        r = client.get("/health", headers={"Origin": "http://localhost:5173"})
        assert r.status_code == 200
        assert "access-control-allow-origin" not in r.headers

    # Wildcard '*' must be rejected by config validation
    with pytest.raises(ValidationError, match="Wildcard"):
        BackendSettings.from_env({"IDC_CORS_ALLOW_ORIGINS": "*"})

    # Invalid scheme rejected
    with pytest.raises(ValidationError, match="Invalid CORS origin"):
        BackendSettings.from_env({"IDC_CORS_ALLOW_ORIGINS": "localhost:5173"})


def test_cors_allows_only_explicitly_configured_origins():
    cfg = BackendSettings.from_env({"IDC_CORS_ALLOW_ORIGINS": "http://localhost:5173, https://app.example.com"})
    app = create_app(cfg)
    with TestClient(app) as client:
        ok = client.get("/health", headers={"Origin": "http://localhost:5173"})
        assert ok.status_code == 200
        assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"

        blocked = client.get("/health", headers={"Origin": "https://evil.example.org"})
        assert blocked.status_code == 200
        assert "access-control-allow-origin" not in blocked.headers


def test_cpu_fallback_device_config_works():
    cfg = BackendSettings.from_env({"IDC_DEVICE": "cpu"})
    app = create_app(cfg)
    with TestClient(app) as client:
        h = HealthResponse.model_validate(client.get("/health").json())
        assert h.device == "cpu"
        assert h.backbone_loaded is False


def test_real_multi_category_reuse_and_mps_stability():
    """Real synthetic test: switch bottle (.npy) -> cable (.pt), verify 1 backbone & 2 banks."""
    app = create_app(BackendSettings.from_env({}))
    img = _png_bytes()
    with TestClient(app) as client:
        # Cold health
        h0 = HealthResponse.model_validate(client.get("/health").json())
        assert h0.backbone_loaded is False and h0.cached_memory_banks == 0

        # Bottle (.npy)
        r_b1 = client.post(
            "/predict",
            data={"category": "bottle", "include_heatmaps": "false", "include_masks": "false"},
            files={"file": ("b1.png", img, "image/png")},
        )
        assert r_b1.status_code == 200
        p_b1 = PredictionResponse.model_validate(r_b1.json())

        # Repeated bottle
        r_b2 = client.post(
            "/predict",
            data={"category": "bottle", "include_heatmaps": "false", "include_masks": "false"},
            files={"file": ("b2.png", img, "image/png")},
        )
        assert r_b2.status_code == 200
        p_b2 = PredictionResponse.model_validate(r_b2.json())
        assert abs(p_b1.anomaly_score - p_b2.anomaly_score) < 1e-6

        # Switch to cable (.pt)
        r_c = client.post(
            "/predict",
            data={"category": "cable", "include_heatmaps": "false", "include_masks": "false"},
            files={"file": ("c1.png", img, "image/png")},
        )
        assert r_c.status_code == 200

        # Verify backbone loaded ONCE, only 2 banks cached, model frozen & eval
        h1 = HealthResponse.model_validate(client.get("/health").json())
        assert h1.backbone_loaded is True
        assert h1.cached_memory_banks == 2
        assert app.state.model_manager.load_count == 1
        assert app.state.model_manager.get_model().training is False
        assert all(not p.requires_grad for p in app.state.model_manager.get_model().parameters())
        assert app.state.memory_bank_manager.get_cache_info()["cached_categories"] == ["bottle", "cable"]
        assert app.state.memory_bank_manager.get_load_count("bottle") == 1
        assert app.state.memory_bank_manager.get_load_count("cable") == 1

        # Batch of 4 with visuals off vs on payload comparison
        files = [("files", (f"x{i}.png", img, "image/png")) for i in range(4)]
        b_off = client.post(
            "/predict/batch",
            data={"category": "bottle", "include_heatmaps": "false", "include_masks": "false"},
            files=files,
        )
        b_on = client.post(
            "/predict/batch",
            data={"category": "bottle", "include_heatmaps": "true", "include_masks": "true"},
            files=files,
        )
        assert b_off.status_code == 200 and b_on.status_code == 200
        assert BatchPredictionResponse.model_validate(b_off.json()).succeeded == 4
        assert BatchPredictionResponse.model_validate(b_on.json()).succeeded == 4
        assert len(b_on.content) > len(b_off.content) * 5
