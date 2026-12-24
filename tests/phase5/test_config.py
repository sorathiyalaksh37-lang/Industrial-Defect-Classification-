"""Focused unit tests for app/backend/config.py (no model or checkpoint loading)."""

from pathlib import Path
import pytest
from pydantic import ValidationError

from app.backend.config import (
    BackendSettings,
    SUPPORTED_CALIBRATION_METHODS,
    SUPPORTED_POST_PROCESSING_METHODS,
    resolve_torch_device,
)


def test_default_settings_load_successfully():
    s = BackendSettings.from_env({})
    assert s.backbone == "wide_resnet50_2"
    assert s.pretrained_weights == "IMAGENET1K_V1"
    assert s.feature_layers == ("layer2", "layer3")
    assert s.feature_dim == 1536
    assert s.image_size == 384
    assert s.default_calibration_method == "global_pooled_p99"
    assert s.default_post_processing == "none"
    assert len(s.supported_categories) == 15
    assert s.max_upload_size_bytes == 10 * 1024 * 1024
    assert s.project_root.is_dir()


def test_device_selection_works():
    dev = resolve_torch_device("auto")
    assert dev in {"cuda", "mps", "cpu"}
    assert resolve_torch_device("cpu") == "cpu"
    with pytest.raises(ValueError, match="Unsupported device"):
        resolve_torch_device("tpu")  # type: ignore[arg-type]


def test_env_variable_overrides_work():
    env = {
        "IDC_DEBUG": "false",
        "IDC_DEVICE": "cpu",
        "IDC_DEFAULT_CALIBRATION": "robust_med_2mad",
        "IDC_DEFAULT_POST_PROCESSING": "cc_min64",
        "IDC_MAX_UPLOAD_SIZE_MB": "5.5",
        "IDC_MAX_BATCH_SIZE": "8",
        "IDC_ALLOWED_EXTENSIONS": ".png,.jpg",
        "IDC_INFERENCE_TIMEOUT_SEC": "15",
    }
    s = BackendSettings.from_env(env)
    assert s.debug is False
    assert s.resolved_device == "cpu"
    assert s.default_calibration_method == "robust_med_2mad"
    assert s.default_post_processing == "cc_min64"
    assert s.max_upload_size_mb == 5.5
    assert s.max_batch_size == 8
    assert s.allowed_image_extensions == (".png", ".jpg")
    assert s.inference_timeout_sec == 15.0


def test_invalid_calibration_method_rejected():
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_DEFAULT_CALIBRATION": "not_a_method"})
    for m in SUPPORTED_CALIBRATION_METHODS:
        assert BackendSettings.from_env({"IDC_DEFAULT_CALIBRATION": m}).default_calibration_method == m


def test_invalid_post_processing_method_rejected():
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_DEFAULT_POST_PROCESSING": "median_blur"})
    for m in SUPPORTED_POST_PROCESSING_METHODS:
        assert BackendSettings.from_env({"IDC_DEFAULT_POST_PROCESSING": m}).default_post_processing == m


def test_invalid_numeric_and_extension_settings_rejected():
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_IMAGE_SIZE": "0"})
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_MAX_BATCH_SIZE": "-2"})
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_MAX_UPLOAD_SIZE_MB": "0"})
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_INFERENCE_TIMEOUT_SEC": "-5"})
    with pytest.raises(ValidationError):
        BackendSettings.from_env({"IDC_ALLOWED_EXTENSIONS": "png,jpg"})


def test_missing_optional_dirs_do_not_block_init(tmp_path: Path):
    fake_dir = tmp_path / "does_not_exist"
    s = BackendSettings.from_env({
        "IDC_MEMORY_BANK_BASE_DIR": str(fake_dir),
        "IDC_REQUIRE_DIRS_EXIST": "false",
    })
    assert s.memory_bank_base_dir == fake_dir
    with pytest.raises(ValidationError, match="does not exist"):
        BackendSettings.from_env({
            "IDC_MEMORY_BANK_BASE_DIR": str(fake_dir),
            "IDC_REQUIRE_DIRS_EXIST": "true",
        })
