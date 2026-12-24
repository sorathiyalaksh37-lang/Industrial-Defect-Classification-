"""Integration tests for app/backend/main.py (Step 5.9: /health and /categories only)."""

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.backend.config import BackendSettings
from app.backend.main import create_app
from app.backend.schemas import CategoriesResponse, ErrorResponse, HealthResponse

EXPECTED_OBJECTS = {
    "bottle", "cable", "capsule", "hazelnut", "metal_nut",
    "pill", "screw", "toothbrush", "transistor", "zipper",
}
EXPECTED_TEXTURES = {"carpet", "grid", "leather", "tile", "wood"}


def test_app_initializes_and_health_does_not_load_model():
    app = create_app(BackendSettings.from_env({}))
    with TestClient(app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        parsed = HealthResponse.model_validate(data)
        assert parsed.status == "ok"
        assert parsed.backbone_loaded is False
        assert parsed.cached_memory_banks == 0
        assert parsed.supported_categories_count == 15
        assert app.state.model_manager.load_count == 0
        assert parsed.device in {"cuda", "mps", "cpu"}


def test_categories_returns_all_15_with_correct_types():
    app = create_app(BackendSettings.from_env({}))
    with TestClient(app) as client:
        resp = client.get("/categories")
        assert resp.status_code == 200
        parsed = CategoriesResponse.model_validate(resp.json())
        assert len(parsed.categories) == 15

        objs = {c.name for c in parsed.categories if c.category_type == "Object"}
        texs = {c.name for c in parsed.categories if c.category_type == "Texture"}
        assert objs == EXPECTED_OBJECTS
        assert texs == EXPECTED_TEXTURES
        assert all(c.memory_bank_available for c in parsed.categories)
        assert all(c.calibration_available for c in parsed.categories)
        assert set(parsed.supported_calibration_methods) == {
            "global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"
        }
        assert set(parsed.supported_post_processing_methods) == {"none", "cc_min64"}


def test_error_response_schema_and_cors_not_wildcard():
    app = create_app(BackendSettings.from_env({}))

    @app.get("/_test_err")
    def _boom():
        raise HTTPException(status_code=404, detail="Resource not found")

    with TestClient(app) as client:
        resp = client.get("/_test_err", headers={"X-Request-ID": "req_abc123"})
        assert resp.status_code == 404
        err = ErrorResponse.model_validate(resp.json())
        assert err.error_code == "HTTP_404"
        assert err.request_id == "req_abc123"
        # Confirm no unsafe wildcard CORS header is emitted
        assert resp.headers.get("access-control-allow-origin") != "*"
