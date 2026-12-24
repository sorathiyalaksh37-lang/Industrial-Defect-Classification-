"""Synthetic unit tests for app/backend/preprocessing.py (no MVTec images loaded)."""

import io
import numpy as np
import pytest
import torch
from PIL import Image

from app.backend.config import BackendSettings
from app.backend.preprocessing import (
    CorruptedImageError,
    EmptyImageError,
    IMAGENET_MEAN,
    IMAGENET_STD,
    OversizedImageError,
    UnsupportedImageFormatError,
    preprocess_image_bytes,
    preprocess_pil_image,
)


def _img_to_bytes(img: Image.Image, fmt: str = "PNG") -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_rgb_grayscale_rgba_preprocessing():
    cfg = BackendSettings.from_env({})
    for mode, size, color in [
        ("RGB", (640, 480), (120, 60, 200)),
        ("L", (500, 500), 128),
        ("RGBA", (300, 200), (80, 140, 220, 180)),
    ]:
        img = Image.new(mode, size, color)
        orig_mode, orig_size = img.mode, img.size
        t = preprocess_pil_image(img, settings=cfg)
        assert tuple(t.shape) == (1, 3, 384, 384)
        assert t.dtype == torch.float32
        assert bool(torch.isfinite(t).all().item()) is True
        # Original image must not be mutated
        assert img.mode == orig_mode and img.size == orig_size


def test_imagenet_normalization_range_and_exact_values():
    cfg = BackendSettings.from_env({})
    black = Image.new("RGB", (384, 384), (0, 0, 0))
    white = Image.new("RGB", (384, 384), (255, 255, 255))

    t_black = preprocess_pil_image(black, settings=cfg)
    t_white = preprocess_pil_image(white, settings=cfg)

    expected_min = ((0.0 - IMAGENET_MEAN) / IMAGENET_STD).view(1, 3, 1, 1)
    expected_max = ((1.0 - IMAGENET_MEAN) / IMAGENET_STD).view(1, 3, 1, 1)
    assert torch.allclose(t_black, expected_min.expand_as(t_black), atol=1e-5)
    assert torch.allclose(t_white, expected_max.expand_as(t_white), atol=1e-5)


def test_deterministic_output_and_raw_tensor():
    cfg = BackendSettings.from_env({})
    arr = np.random.default_rng(42).integers(0, 256, size=(128, 128, 3), dtype=np.uint8)
    raw_bytes = _img_to_bytes(Image.fromarray(arr, mode="RGB"), "PNG")

    t1, r1 = preprocess_image_bytes(raw_bytes, filename="sample.png", settings=cfg, return_raw_tensor=True)
    t2, r2 = preprocess_image_bytes(raw_bytes, filename="sample.png", settings=cfg, return_raw_tensor=True)
    assert torch.equal(t1, t2)
    assert torch.equal(r1, r2)
    assert tuple(r1.shape) == (3, 384, 384)
    assert float(r1.min().item()) >= 0.0 and float(r1.max().item()) <= 1.0


def test_rejects_empty_and_corrupted_and_invalid_type():
    cfg = BackendSettings.from_env({})
    with pytest.raises(EmptyImageError):
        preprocess_image_bytes(b"", filename="empty.png", settings=cfg)
    with pytest.raises(CorruptedImageError):
        preprocess_image_bytes(b"not-really-an-image", filename="bad.png", settings=cfg)
    with pytest.raises(CorruptedImageError):
        preprocess_pil_image("not-a-pil-image", settings=cfg)  # type: ignore[arg-type]


def test_rejects_unsupported_extension_and_spoofed_format():
    cfg = BackendSettings.from_env({})
    img = Image.new("RGB", (64, 64), (10, 20, 30))
    png_bytes = _img_to_bytes(img, "PNG")

    with pytest.raises(UnsupportedImageFormatError):
        preprocess_image_bytes(png_bytes, filename="image.exe", settings=cfg)

    # Actual WEBP bytes disguised with .png extension
    webp_bytes = _img_to_bytes(img, "WEBP")
    with pytest.raises(UnsupportedImageFormatError, match="actual image format"):
        preprocess_image_bytes(webp_bytes, filename="spoofed.png", settings=cfg)


def test_rejects_oversized_upload():
    cfg = BackendSettings(max_upload_size_mb=0.001)  # ~1 KB
    arr = np.random.default_rng(7).integers(0, 256, size=(200, 200, 3), dtype=np.uint8)
    big_bytes = _img_to_bytes(Image.fromarray(arr, mode="RGB"), "PNG")
    with pytest.raises(OversizedImageError, match="exceeds limit"):
        preprocess_image_bytes(big_bytes, filename="big.png", settings=cfg)
