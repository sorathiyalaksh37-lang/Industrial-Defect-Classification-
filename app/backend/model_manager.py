"""Thread-safe PatchCore WideResNet50-2 backbone manager.

Loads the frozen pretrained torchvision `wide_resnet50_2` (`IMAGENET1K_V1`)
backbone once using cached Torch Hub weights and exposes `layer2` + `layer3`
feature extraction (1536-dim) matching Phase 4 (`03_model_architecture.ipynb`).
Does NOT load memory banks or run full prediction pipelines.
"""

from __future__ import annotations

import threading
import time
from typing import Any

import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision.models import Wide_ResNet50_2_Weights, wide_resnet50_2

from app.backend.config import BackendSettings, get_settings, resolve_torch_device

_EXPECTED_BACKBONE = "wide_resnet50_2"
_EXPECTED_WEIGHTS = "IMAGENET1K_V1"


class ModelManagerError(RuntimeError):
    """Raised when PatchCore backbone initialization or configuration fails."""


class PatchCoreModelManager:
    """Manages a single frozen WideResNet50-2 backbone instance."""

    def __init__(self, settings: BackendSettings | None = None) -> None:
        self.settings = settings or get_settings()
        self._lock = threading.Lock()
        self._model: nn.Module | None = None
        self._device: torch.device | None = None
        self._hooks: list[Any] = []
        self._features: dict[str, torch.Tensor] = {}
        self._load_count: int = 0
        self._load_time_sec: float | None = None

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._device is not None

    @property
    def load_count(self) -> int:
        return self._load_count

    @property
    def load_time_sec(self) -> float | None:
        return self._load_time_sec

    def _validate_model_settings(self) -> None:
        if self.settings.backbone != _EXPECTED_BACKBONE:
            raise ModelManagerError(
                f"Unsupported backbone {self.settings.backbone!r}. "
                f"Expected {_EXPECTED_BACKBONE!r}; refusing to substitute another architecture."
            )
        if self.settings.pretrained_weights != _EXPECTED_WEIGHTS:
            raise ModelManagerError(
                f"Unsupported pretrained weights {self.settings.pretrained_weights!r}. "
                f"Expected {_EXPECTED_WEIGHTS!r}; refusing to substitute another weight version."
            )
        if tuple(self.settings.feature_layers) != ("layer2", "layer3"):
            raise ModelManagerError(
                f"Unsupported feature layers {self.settings.feature_layers!r}. "
                "Expected ('layer2', 'layer3')."
            )

    def _resolve_device(self) -> torch.device:
        try:
            device_str = resolve_torch_device(self.settings.device_preference)
        except Exception as exc:
            raise ModelManagerError(f"Invalid device selection: {exc}") from exc

        if device_str == "cuda" and not torch.cuda.is_available():
            raise ModelManagerError("CUDA requested but torch.cuda.is_available() is False.")
        if device_str == "mps" and not torch.backends.mps.is_available():
            raise ModelManagerError("MPS requested but torch.backends.mps.is_available() is False.")
        return torch.device(device_str)

    def load(self) -> nn.Module:
        """Load the frozen backbone once and return it. Safe to call repeatedly."""
        if self._model is not None:
            return self._model

        with self._lock:
            if self._model is not None:
                return self._model

            self._validate_model_settings()
            device = self._resolve_device()
            t0 = time.perf_counter()

            try:
                weights = Wide_ResNet50_2_Weights.IMAGENET1K_V1
                model = wide_resnet50_2(weights=weights)
            except Exception as exc:
                raise ModelManagerError(
                    f"Failed to initialize {_EXPECTED_BACKBONE} with {_EXPECTED_WEIGHTS}: {exc}"
                ) from exc

            if not (hasattr(model, "layer2") and hasattr(model, "layer3")):
                raise ModelManagerError("Loaded backbone is missing required layer2/layer3 modules.")

            model.to(device)
            model.eval()
            for param in model.parameters():
                param.requires_grad = False

            self._features.clear()
            h2 = model.layer2.register_forward_hook(
                lambda _m, _i, out: self._features.__setitem__("layer2", out)
            )
            h3 = model.layer3.register_forward_hook(
                lambda _m, _i, out: self._features.__setitem__("layer3", out)
            )

            self._model = model
            self._device = device
            self._hooks = [h2, h3]
            self._load_count += 1
            self._load_time_sec = time.perf_counter() - t0
            return self._model

    def get_model(self) -> nn.Module:
        """Return the loaded backbone instance (loads lazily once if needed)."""
        return self.load()

    def get_device(self) -> torch.device:
        """Return the resolved torch.device for the loaded backbone."""
        if self._device is None:
            self.load()
        assert self._device is not None
        return self._device

    def extract_patch_embeddings(self, x_batch: torch.Tensor) -> tuple[torch.Tensor, tuple[int, int]]:
        """Extract 1536-dim PatchCore patch embeddings matching Phase 4 Cell 144.

        Uses `torch.inference_mode()` so no autograd state is tracked.
        """
        model = self.get_model()
        device = self.get_device()
        x_in = x_batch.to(device)

        with torch.inference_mode():
            self._features.clear()
            _ = model(x_in)
            f2 = F.avg_pool2d(self._features["layer2"], kernel_size=3, stride=1, padding=1)
            f3 = F.avg_pool2d(self._features["layer3"], kernel_size=3, stride=1, padding=1)
            f3_up = F.interpolate(f3, size=f2.shape[-2:], mode="bilinear", align_corners=False)
            cat = torch.cat([f2, f3_up], dim=1)  # [B, 1536, 48, 48] for 384x384 input
            b, c, h, w = cat.shape
            patches = cat.permute(0, 2, 3, 1).reshape(b, h * w, c)
            self._features.clear()
        return patches, (h, w)

    def get_metadata(self) -> dict[str, Any]:
        return {
            "backbone": self.settings.backbone,
            "weights": f"Wide_ResNet50_2_Weights.{self.settings.pretrained_weights}",
            "feature_layers": list(self.settings.feature_layers),
            "feature_dim": self.settings.feature_dim,
            "device": str(self._device) if self._device is not None else None,
            "is_loaded": self.is_loaded,
            "load_count": self._load_count,
            "load_time_sec": round(self._load_time_sec, 4) if self._load_time_sec is not None else None,
        }

    def close(self) -> None:
        """Remove registered hooks and release references."""
        with self._lock:
            for hk in self._hooks:
                hk.remove()
            self._hooks.clear()
            self._features.clear()
            self._model = None
            self._device = None
