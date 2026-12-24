"""Unit tests for app/backend/inference.py using synthetic images and tensors only."""

from pathlib import Path
import numpy as np
import pytest
import torch
from PIL import Image

from app.backend.config import BackendSettings
from app.backend.inference import (
    CalibrationLookupError,
    InferenceError,
    PatchCoreInferenceEngine,
    apply_cc_min64,
    compute_min_patch_distances,
)


@pytest.fixture(scope="module")
def engine():
    eng = PatchCoreInferenceEngine(BackendSettings.from_env({}))
    yield eng
    eng.model_manager.close()


def test_chunked_distance_matches_exact_cdist():
    g = torch.Generator().manual_seed(42)
    patches = torch.randn(2304, 1536, generator=g)
    bank = torch.randn(500, 1536, generator=g)
    d_full = compute_min_patch_distances(patches, bank, chunk_size=5000)
    d_chunk = compute_min_patch_distances(patches, bank, chunk_size=256)
    assert torch.allclose(d_full, d_chunk, atol=1e-5)
    # Identical vector should have distance ~0; perturbed vector strictly higher
    d_same = compute_min_patch_distances(bank[:1], bank)
    d_far = compute_min_patch_distances(bank[:1] + 5.0, bank)
    assert float(d_same.item()) < 1e-4
    assert float(d_far.item()) > float(d_same.item())


def test_synthetic_inference_outputs_and_determinism(engine: PatchCoreInferenceEngine):
    img = Image.new("RGB", (384, 384), (120, 120, 120))
    r1 = engine.predict_pil(img, category="bottle", calibration_method="global_pooled_p99", post_processing="none")
    r2 = engine.predict_pil(img, category="bottle", calibration_method="global_pooled_p99", post_processing="none")

    assert r1.patch_grid_shape == (48, 48)
    assert r1.image_size == (384, 384)
    assert r1.patch_anomaly_map.shape == (48, 48)
    assert r1.anomaly_map.shape == (384, 384)
    assert r1.anomaly_map.dtype == np.float32
    assert bool(np.isfinite(r1.anomaly_map).all()) is True
    assert r1.calibration_status == "calibrated"
    assert r1.is_anomalous in {True, False}
    # Image score must equal max(patch_anomaly_map) per Phase 4 definition
    assert abs(r1.anomaly_score - float(r1.patch_anomaly_map.max())) < 1e-5
    # Determinism check
    assert abs(r1.anomaly_score - r2.anomaly_score) < 1e-6
    assert np.allclose(r1.anomaly_map, r2.anomaly_map, atol=1e-6)


def test_calibration_lookup_for_all_3_methods_and_cable(engine: PatchCoreInferenceEngine):
    for cat in ("bottle", "cable", "carpet"):
        for method in ("global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"):
            info = engine.get_calibration_info(cat, method)
            assert info.is_calibrated is True
            assert info.image_threshold is not None
            assert info.pixel_threshold is not None


def test_missing_calibration_returns_uncalibrated_status(tmp_path: Path):
    cfg = BackendSettings(calibration_dir=tmp_path, memory_bank_base_dir=tmp_path)
    eng = PatchCoreInferenceEngine(settings=cfg)
    info = eng.get_calibration_info("bottle", "robust_med_2mad")
    assert info.is_calibrated is False
    assert info.image_threshold is None
    assert info.pixel_threshold is None


def test_cc_min64_post_processing_filters_small_blobs(engine: PatchCoreInferenceEngine):
    mask = np.zeros((100, 100), dtype=np.uint8)
    mask[0:4, 0:4] = 1     # 16 px -> removed
    mask[20:30, 20:30] = 1 # 100 px -> kept
    out, n_kept = apply_cc_min64(mask)
    assert n_kept == 1
    assert int(out.sum()) == 100

    img = Image.new("RGB", (384, 384), (100, 150, 200))
    res = engine.predict_pil(img, category="cable", calibration_method="robust_med_2mad", post_processing="cc_min64")
    assert res.post_processing == "cc_min64"
    assert res.post_processed_mask is not None
    assert res.post_processed_map is not None
    assert res.anomaly_map.shape == (384, 384)  # raw map preserved


def test_invalid_category_and_methods_rejected(engine: PatchCoreInferenceEngine):
    img = Image.new("RGB", (384, 384), (0, 0, 0))
    with pytest.raises(InferenceError, match="Unknown category"):
        engine.predict_pil(img, category="invalid_cat")
    with pytest.raises(CalibrationLookupError, match="Unsupported calibration"):
        engine.predict_pil(img, category="bottle", calibration_method="bad_cal")  # type: ignore[arg-type]
    with pytest.raises(InferenceError, match="Unsupported post_processing"):
        engine.predict_pil(img, category="bottle", post_processing="bad_pp")  # type: ignore[arg-type]
