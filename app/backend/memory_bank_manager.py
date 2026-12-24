"""Thread-safe PatchCore memory-bank manager for all 15 MVTec AD categories.

Supports both legacy `.pt` memory banks (`cable`, `hazelnut`, `carpet`, `leather`)
and `.npy` memory banks (remaining 11 categories), returning validated `float32`
PyTorch tensors of shape `[K, 1536]` with lazy on-demand CPU caching.
"""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any

import numpy as np
import torch

from app.backend.config import BackendSettings, get_settings


class MemoryBankError(RuntimeError):
    """Raised when a memory bank is missing, invalid, or fails validation."""


class PatchCoreMemoryBankManager:
    """Manages loading, validation, and thread-safe caching of PatchCore memory banks."""

    def __init__(self, settings: BackendSettings | None = None) -> None:
        self.settings = settings or get_settings()
        self._lock = threading.Lock()
        self._cache: dict[str, torch.Tensor] = {}
        self._load_counts: dict[str, int] = {}

    def list_categories(self) -> tuple[str, ...]:
        """Return all configured supported category names."""
        return self.settings.supported_categories

    def category_exists(self, category: str) -> bool:
        """Return True if category is supported and its memory bank file exists."""
        if category not in self.settings.supported_categories:
            return False
        return self.settings.get_memory_bank_path(category).is_file()

    def get_bank_path(self, category: str) -> Path:
        if category not in self.settings.supported_categories:
            raise MemoryBankError(
                f"Unknown category {category!r}. Supported categories: {list(self.settings.supported_categories)}"
            )
        path = self.settings.get_memory_bank_path(category)
        if not path.is_file():
            raise MemoryBankError(f"Memory bank file not found for category {category!r}: {path}")
        return path

    def _validate_and_normalize_tensor(self, obj: Any, category: str, path: Path) -> torch.Tensor:
        if isinstance(obj, np.ndarray):
            tensor = torch.from_numpy(obj.copy())
        elif isinstance(obj, torch.Tensor):
            tensor = obj.detach().cpu()
        else:
            raise MemoryBankError(
                f"Unsupported memory-bank object type {type(obj).__name__} in {path}"
            )

        if tensor.ndim != 2:
            raise MemoryBankError(
                f"Memory bank for {category!r} must be 2D [K, {self.settings.feature_dim}], "
                f"got shape {tuple(tensor.shape)} ({path})"
            )
        if tensor.shape[0] == 0:
            raise MemoryBankError(f"Memory bank for {category!r} is empty (shape={tuple(tensor.shape)})")
        if tensor.shape[1] != self.settings.feature_dim:
            raise MemoryBankError(
                f"Memory bank feature dim mismatch for {category!r}: "
                f"expected {self.settings.feature_dim}, got {tensor.shape[1]} ({path})"
            )

        if tensor.dtype != torch.float32:
            tensor = tensor.to(dtype=torch.float32)

        if not bool(torch.isfinite(tensor).all().item()):
            raise MemoryBankError(f"Memory bank for {category!r} contains NaN or Inf values ({path})")

        return tensor.contiguous()

    def _load_from_disk(self, category: str) -> torch.Tensor:
        path = self.get_bank_path(category)
        suffix = path.suffix.lower()

        if suffix == ".npy":
            try:
                arr = np.load(path)
            except Exception as exc:
                raise MemoryBankError(f"Failed to load .npy memory bank {path}: {exc}") from exc
            return self._validate_and_normalize_tensor(arr, category, path)

        if suffix == ".pt":
            try:
                # Safe CPU-only deserialization (prevents arbitrary pickle execution)
                obj = torch.load(path, map_location="cpu", weights_only=True)
            except Exception as exc:
                raise MemoryBankError(f"Failed to load .pt memory bank {path}: {exc}") from exc
            return self._validate_and_normalize_tensor(obj, category, path)

        raise MemoryBankError(f"Unsupported memory-bank format {suffix!r} for {category!r}: {path}")

    def get_memory_bank(self, category: str, device: str | torch.device | None = None) -> torch.Tensor:
        """Return validated `[K, 1536]` float32 tensor from cache (loading once on demand).

        Cached tensors always stay on CPU. If `device` is supplied, a view/copy on
        that device is returned without pinning all 15 banks on GPU/MPS.
        """
        if category not in self.settings.supported_categories:
            raise MemoryBankError(
                f"Unknown category {category!r}. Supported categories: {list(self.settings.supported_categories)}"
            )

        tensor = self._cache.get(category)
        if tensor is None:
            with self._lock:
                tensor = self._cache.get(category)
                if tensor is None:
                    tensor = self._load_from_disk(category)
                    self._cache[category] = tensor
                    self._load_counts[category] = self._load_counts.get(category, 0) + 1

        if device is None:
            return tensor
        return tensor.to(device=device)

    def get_load_count(self, category: str) -> int:
        return self._load_counts.get(category, 0)

    def get_cache_info(self) -> dict[str, Any]:
        with self._lock:
            total_bytes = sum(t.nelement() * t.element_size() for t in self._cache.values())
            return {
                "cached_categories": sorted(self._cache.keys()),
                "cached_count": len(self._cache),
                "total_cached_mb": round(total_bytes / (1024 ** 2), 2),
                "load_counts": dict(self._load_counts),
            }

    def preload_all(self) -> dict[str, tuple[int, int]]:
        """Optionally preload all 15 banks into CPU cache."""
        return {cat: tuple(self.get_memory_bank(cat).shape) for cat in self.list_categories()}

    def clear_cache(self) -> None:
        with self._lock:
            self._cache.clear()
