"""Backend image preprocessing pipeline matching Phase 4 PatchCore exactly.

Reference: `notebooks/03_model_architecture.ipynb`, Cell 144 (`preprocess_patchcore_image`).
Unlike the Phase 3 CNN Autoencoder (`zero_one` scaling `[0, 1]`), PatchCore applies
ImageNet mean/std normalization after `[0, 1]` scaling:
  1. Validate upload size, extension (if provided), actual PIL format, and dimensions.
  2. Convert to RGB (`img.convert("RGB")`).
  3. Resize to `384 x 384` using `Image.BILINEAR`.
  4. Convert to `float32` scaled to `[0, 1]`, permute to `[3, 384, 384]`.
  5. Normalize with `mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`.
  6. Add batch dimension -> `[1, 3, 384, 384]`.
"""

from __future__ import annotations

import io
from pathlib import Path
from typing import Any

import numpy as np
import torch
from PIL import Image, UnidentifiedImageError

from app.backend.config import BackendSettings, get_settings

IMAGENET_MEAN = torch.tensor([0.485, 0.456, 0.406], dtype=torch.float32).view(3, 1, 1)
IMAGENET_STD = torch.tensor([0.229, 0.224, 0.225], dtype=torch.float32).view(3, 1, 1)

# Map allowed extensions to expected PIL format strings
_EXT_TO_PIL_FORMATS: dict[str, set[str]] = {
    ".png": {"PNG"},
    ".jpg": {"JPEG", "MPO"},
    ".jpeg": {"JPEG", "MPO"},
    ".bmp": {"BMP"},
    ".tif": {"TIFF"},
    ".tiff": {"TIFF"},
}

MAX_IMAGE_PIXELS_SAFE = 40_000_000  # 40 MP guard against decompression bombs


class ImagePreprocessingError(ValueError):
    """Base exception for invalid or unsafe image inputs."""


class EmptyImageError(ImagePreprocessingError):
    """Raised when uploaded image bytes are empty."""


class OversizedImageError(ImagePreprocessingError):
    """Raised when upload byte size or pixel count exceeds configured limits."""


class UnsupportedImageFormatError(ImagePreprocessingError):
    """Raised when file extension or actual image format is not allowed."""


class CorruptedImageError(ImagePreprocessingError):
    """Raised when image bytes cannot be decoded as a valid image."""


def _allowed_pil_formats(settings: BackendSettings) -> set[str]:
    formats: set[str] = set()
    for ext in settings.allowed_image_extensions:
        formats.update(_EXT_TO_PIL_FORMATS.get(ext.lower(), set()))
    return formats


def _validate_extension(filename: str | None, settings: BackendSettings) -> None:
    if not filename:
        return
    ext = Path(filename).suffix.lower()
    if not ext or ext not in settings.allowed_image_extensions:
        raise UnsupportedImageFormatError(
            f"Unsupported image extension {ext!r}. Allowed: {list(settings.allowed_image_extensions)}"
        )


def _validate_pil_image(img: Image.Image, settings: BackendSettings, expected_format: str | None = None) -> None:
    w, h = img.size
    if w <= 0 or h <= 0:
        raise CorruptedImageError(f"Image has invalid dimensions: {img.size}")
    if w * h > MAX_IMAGE_PIXELS_SAFE:
        raise OversizedImageError(
            f"Image dimensions ({w}x{h} = {w * h:,} px) exceed safety limit ({MAX_IMAGE_PIXELS_SAFE:,} px)."
        )
    if expected_format is not None:
        allowed_fmts = _allowed_pil_formats(settings)
        fmt_upper = expected_format.upper()
        if fmt_upper not in allowed_fmts:
            raise UnsupportedImageFormatError(
                f"Unsupported actual image format {fmt_upper!r}. Allowed: {sorted(allowed_fmts)}"
            )


def preprocess_pil_image(
    img: Image.Image,
    settings: BackendSettings | None = None,
    return_raw_tensor: bool = False,
) -> torch.Tensor | tuple[torch.Tensor, torch.Tensor]:
    """Preprocess a PIL Image without mutating it into `[1, 3, H, W]` float32 tensor.

    If `return_raw_tensor=True`, returns `(normalized_batch, raw_zero_one_chw)` where
    `raw_zero_one_chw` is `[3, H, W]` in `[0, 1]` for overlay visualization.
    """
    cfg = settings or get_settings()
    if not isinstance(img, Image.Image):
        raise CorruptedImageError(f"Expected a PIL.Image.Image instance, got {type(img).__name__}")

    _validate_pil_image(img, cfg, expected_format=None)

    image_size = cfg.image_size
    # Non-mutating conversion & resize
    img_rgb = img.convert("RGB").resize((image_size, image_size), resample=Image.BILINEAR)
    arr = np.asarray(img_rgb, dtype=np.float32) / 255.0
    raw_chw = torch.from_numpy(arr.copy()).permute(2, 0, 1).contiguous()
    norm_chw = (raw_chw - IMAGENET_MEAN) / IMAGENET_STD

    if not bool(torch.isfinite(norm_chw).all().item()):
        raise CorruptedImageError("Preprocessed image tensor contains non-finite values.")

    batch_tensor = norm_chw.unsqueeze(0)  # [1, 3, image_size, image_size]
    if return_raw_tensor:
        return batch_tensor, raw_chw
    return batch_tensor


def preprocess_image_bytes(
    data: bytes,
    filename: str | None = None,
    settings: BackendSettings | None = None,
    return_raw_tensor: bool = False,
) -> torch.Tensor | tuple[torch.Tensor, torch.Tensor]:
    """Validate and preprocess raw uploaded image bytes for PatchCore inference."""
    cfg = settings or get_settings()
    if not isinstance(data, (bytes, bytearray)) or len(data) == 0:
        raise EmptyImageError("Uploaded image data is empty.")

    if len(data) > cfg.max_upload_size_bytes:
        raise OversizedImageError(
            f"Upload size ({len(data):,} bytes) exceeds limit ({cfg.max_upload_size_bytes:,} bytes)."
        )

    _validate_extension(filename, cfg)

    try:
        with Image.open(io.BytesIO(data)) as img:
            actual_format = img.format
            if actual_format is None:
                raise UnsupportedImageFormatError("Could not determine actual image format.")
            _validate_pil_image(img, cfg, expected_format=actual_format)
            img.load()  # force decode to catch truncated/corrupted payloads
            return preprocess_pil_image(img, settings=cfg, return_raw_tensor=return_raw_tensor)
    except ImagePreprocessingError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise CorruptedImageError(f"Failed to decode image bytes: {exc}") from exc


def get_preprocessing_metadata(settings: BackendSettings | None = None) -> dict[str, Any]:
    cfg = settings or get_settings()
    return {
        "image_size": cfg.image_size,
        "channels": 3,
        "color_mode": "RGB",
        "interpolation": "PIL.Image.BILINEAR",
        "normalization": "imagenet",
        "imagenet_mean": [0.485, 0.456, 0.406],
        "imagenet_std": [0.229, 0.224, 0.225],
        "output_dtype": "torch.float32",
        "output_shape": [1, 3, cfg.image_size, cfg.image_size],
        "reference": "notebooks/03_model_architecture.ipynb (Cell 144: preprocess_patchcore_image)",
    }
