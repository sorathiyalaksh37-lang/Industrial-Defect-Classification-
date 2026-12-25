"""Centralized backend configuration for the PatchCore FastAPI service.

Uses Pydantic v2 BaseModel + explicit environment-variable loading so no extra
`pydantic-settings` dependency is required. Does NOT load model weights or
memory banks on initialization.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

CalibrationMethod = Literal["global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"]
PostProcessingMethod = Literal["none", "cc_min64"]
DevicePreference = Literal["auto", "cuda", "mps", "cpu"]

SUPPORTED_CALIBRATION_METHODS: tuple[str, ...] = (
    "global_pooled_p99",
    "img_bal_p99_cov95",
    "robust_med_2mad",
)
SUPPORTED_POST_PROCESSING_METHODS: tuple[str, ...] = (
    "none",
    "cc_min64",
)
SUPPORTED_CATEGORIES: tuple[str, ...] = (
    "bottle", "cable", "capsule", "hazelnut", "metal_nut",
    "pill", "screw", "toothbrush", "transistor", "zipper",
    "carpet", "grid", "leather", "tile", "wood",
)

DEFAULT_PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _parse_bool(raw: str | None, default: bool) -> bool:
    if raw is None or raw.strip() == "":
        return default
    val = raw.strip().lower()
    if val in {"1", "true", "yes", "on"}:
        return True
    if val in {"0", "false", "no", "off"}:
        return False
    raise ValueError(f"Invalid boolean environment value: {raw!r}")


def _parse_list(raw: str | None, default: tuple[str, ...]) -> tuple[str, ...]:
    if raw is None or raw.strip() == "":
        return default
    items = tuple(p.strip().lower() for p in raw.split(",") if p.strip())
    if not items:
        raise ValueError(f"Expected non-empty comma-separated list, got: {raw!r}")
    return items


def resolve_torch_device(preference: DevicePreference = "auto") -> str:
    """Resolve runtime device without loading any model weights.

    Priority when preference == "auto": CUDA -> MPS -> CPU.
    """
    if preference not in {"auto", "cuda", "mps", "cpu"}:
        raise ValueError(f"Unsupported device preference: {preference!r}")
    if preference != "auto":
        return preference
    import torch

    if torch.cuda.is_available():
        return "cuda"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


class BackendSettings(BaseModel):
    """Validated settings for the Industrial Defect Classification API."""

    # Project settings
    app_name: str = "Industrial Defect Classification API"
    app_version: str = "0.1.0"
    debug: bool = True

    # Directory settings (verified against repository layout)
    project_root: Path = DEFAULT_PROJECT_ROOT
    checkpoint_dir: Path = DEFAULT_PROJECT_ROOT / "models" / "checkpoints"
    memory_bank_base_dir: Path = DEFAULT_PROJECT_ROOT / "results" / "metrics" / "model_architecture"
    calibration_dir: Path = (
        DEFAULT_PROJECT_ROOT / "results" / "metrics" / "model_architecture" / "patchcore_calibration_analysis"
    )
    require_dirs_exist: bool = False

    # Model settings (matched to Phase 4 PatchCore implementation)
    backbone: str = "wide_resnet50_2"
    pretrained_weights: str = "IMAGENET1K_V1"
    feature_layers: tuple[str, ...] = ("layer2", "layer3")
    feature_dim: int = Field(default=1536, gt=0)
    image_size: int = Field(default=384, gt=0)
    gaussian_sigma: float = Field(default=4.0, ge=0.0)

    # Hardware / device selection
    device_preference: DevicePreference = "auto"

    # Calibration & optional post-processing (development candidates only)
    default_calibration_method: CalibrationMethod = "global_pooled_p99"
    default_post_processing: PostProcessingMethod = "none"

    # Inference limits & upload validation
    max_upload_size_mb: float = Field(default=10.0, gt=0.0)
    max_batch_size: int = Field(default=16, gt=0)
    allowed_image_extensions: tuple[str, ...] = (".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff")
    inference_timeout_sec: float = Field(default=30.0, gt=0.0)

    # API settings
    supported_categories: tuple[str, ...] = SUPPORTED_CATEGORIES
    cors_allow_origins: tuple[str, ...] = ()

    @field_validator("cors_allow_origins")
    @classmethod
    def _validate_cors_origins(cls, origins: tuple[str, ...]) -> tuple[str, ...]:
        cleaned: list[str] = []
        for origin in origins:
            o = origin.strip().rstrip("/")
            if not o:
                continue
            if o == "*":
                raise ValueError("Wildcard '*' CORS origin is not allowed; specify explicit origins.")
            if not (o.startswith("http://") or o.startswith("https://")):
                raise ValueError(f"Invalid CORS origin {origin!r}; must start with http:// or https://")
            cleaned.append(o)
        return tuple(cleaned)

    @field_validator("allowed_image_extensions")
    @classmethod
    def _validate_extensions(cls, exts: tuple[str, ...]) -> tuple[str, ...]:
        if not exts:
            raise ValueError("allowed_image_extensions must not be empty")
        normalized = []
        for ext in exts:
            e = ext.strip().lower()
            if not e.startswith(".") or len(e) < 2:
                raise ValueError(f"Invalid image extension {ext!r}; must start with '.' (e.g. '.png')")
            normalized.append(e)
        return tuple(normalized)

    @field_validator("feature_layers")
    @classmethod
    def _validate_layers(cls, layers: tuple[str, ...]) -> tuple[str, ...]:
        if not layers:
            raise ValueError("feature_layers must not be empty")
        return layers

    @model_validator(mode="after")
    def _validate_dirs(self) -> "BackendSettings":
        if self.require_dirs_exist:
            for name, path in (
                ("project_root", self.project_root),
                ("checkpoint_dir", self.checkpoint_dir),
                ("memory_bank_base_dir", self.memory_bank_base_dir),
                ("calibration_dir", self.calibration_dir),
            ):
                if not path.is_dir():
                    raise ValueError(f"Required directory '{name}' does not exist: {path}")
        return self

    @property
    def max_upload_size_bytes(self) -> int:
        return int(self.max_upload_size_mb * 1024 * 1024)

    @property
    def resolved_device(self) -> str:
        return resolve_torch_device(self.device_preference)

    def get_memory_bank_path(self, category: str) -> Path:
        """Return the verified path for a category's memory bank (.npy or .pt)."""
        if category not in self.supported_categories:
            raise ValueError(f"Unsupported category: {category!r}")
        cdir = self.memory_bank_base_dir / category / "patchcore"
        npy_path = cdir / "memory_bank.npy"
        if npy_path.exists():
            return npy_path
        return cdir / f"{category}_patchcore_memory_bank.pt"

    @classmethod
    def from_env(cls, env: dict[str, str] | None = None) -> "BackendSettings":
        """Build validated settings with optional environment-variable overrides."""
        source = os.environ if env is None else env
        root = Path(source.get("IDC_PROJECT_ROOT", str(DEFAULT_PROJECT_ROOT))).expanduser().resolve()

        kwargs: dict = {
            "app_name": source.get("IDC_APP_NAME", "Industrial Defect Classification API"),
            "app_version": source.get("IDC_APP_VERSION", "0.1.0"),
            "debug": _parse_bool(source.get("IDC_DEBUG"), True),
            "project_root": root,
            "checkpoint_dir": Path(source.get("IDC_CHECKPOINT_DIR", str(root / "models" / "checkpoints"))),
            "memory_bank_base_dir": Path(
                source.get("IDC_MEMORY_BANK_BASE_DIR", str(root / "results" / "metrics" / "model_architecture"))
            ),
            "calibration_dir": Path(
                source.get(
                    "IDC_CALIBRATION_DIR",
                    str(root / "results" / "metrics" / "model_architecture" / "patchcore_calibration_analysis"),
                )
            ),
            "require_dirs_exist": _parse_bool(source.get("IDC_REQUIRE_DIRS_EXIST"), False),
            "device_preference": source.get("IDC_DEVICE", "auto").strip().lower(),
            "default_calibration_method": source.get("IDC_DEFAULT_CALIBRATION", "global_pooled_p99").strip(),
            "default_post_processing": source.get("IDC_DEFAULT_POST_PROCESSING", "none").strip(),
            "allowed_image_extensions": _parse_list(
                source.get("IDC_ALLOWED_EXTENSIONS"),
                (".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff"),
            ),
            "cors_allow_origins": _parse_list(
                source.get("IDC_CORS_ALLOW_ORIGINS"),
                (),
            ),
        }

        if "IDC_IMAGE_SIZE" in source:
            kwargs["image_size"] = int(source["IDC_IMAGE_SIZE"])
        if "IDC_MAX_UPLOAD_SIZE_MB" in source:
            kwargs["max_upload_size_mb"] = float(source["IDC_MAX_UPLOAD_SIZE_MB"])
        if "IDC_MAX_BATCH_SIZE" in source:
            kwargs["max_batch_size"] = int(source["IDC_MAX_BATCH_SIZE"])
        if "IDC_INFERENCE_TIMEOUT_SEC" in source:
            kwargs["inference_timeout_sec"] = float(source["IDC_INFERENCE_TIMEOUT_SEC"])

        return cls(**kwargs)


@lru_cache(maxsize=1)
def get_settings() -> BackendSettings:
    """Return cached BackendSettings loaded from environment variables."""
    return BackendSettings.from_env()
