"""Core PatchCore inference engine and anomaly scoring (Phase 5 – Step 5.7).

Integrates:
- `PatchCoreModelManager` (frozen `wide_resnet50_2`, `layer2` + `layer3`, 1536-dim)
- `PatchCoreMemoryBankManager` (lazy CPU-cached `[K, 1536]` float32 banks)
- `preprocessing.py` (RGB bilinear 384×384 + ImageNet normalization)
- Validation-only calibration lookup (`global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`)
- Optional post-processing (`none`, `cc_min64` using 8-connectivity)

Never loads official test images, masks, or test metric files.
"""

from __future__ import annotations

import json
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from PIL import Image
from scipy.ndimage import gaussian_filter, label

from app.backend.config import (
    BackendSettings,
    CalibrationMethod,
    PostProcessingMethod,
    SUPPORTED_CALIBRATION_METHODS,
    SUPPORTED_POST_PROCESSING_METHODS,
    get_settings,
)
from app.backend.memory_bank_manager import PatchCoreMemoryBankManager
from app.backend.model_manager import PatchCoreModelManager
from app.backend.preprocessing import preprocess_image_bytes, preprocess_pil_image

_CONN_8 = np.ones((3, 3), dtype=np.uint8)
_CC_MIN64_AREA = 64


class InferenceError(RuntimeError):
    """Raised when PatchCore inference fails or receives invalid arguments."""


class CalibrationLookupError(InferenceError):
    """Raised when an invalid calibration method is requested."""


@dataclass
class CalibrationInfo:
    category: str
    calibration_method: str
    image_threshold: float | None
    pixel_threshold: float | None
    image_threshold_source: str | None
    pixel_threshold_source: str | None
    is_calibrated: bool


@dataclass
class PatchCoreInferenceResult:
    """Structured Python result returned by `PatchCoreInferenceEngine`."""

    category: str
    anomaly_score: float
    image_threshold: float | None
    pixel_threshold: float | None
    is_anomalous: bool | None
    calibration_method: str
    calibration_status: str  # "calibrated" | "uncalibrated"
    post_processing: str
    patch_grid_shape: tuple[int, int]
    image_size: tuple[int, int]
    patch_anomaly_map: np.ndarray        # [48, 48] float32 raw min distances
    anomaly_map: np.ndarray              # [384, 384] float32 Gaussian-smoothed (sigma=4.0)
    binary_mask: np.ndarray | None       # [384, 384] uint8 (0/1) when pixel_threshold available
    post_processed_map: np.ndarray | None  # [384, 384] float32 zeroed outside kept mask (when cc_min64)
    post_processed_mask: np.ndarray | None  # [384, 384] uint8 (0/1) when cc_min64
    anomalous_pixel_pct: float | None
    connected_components: int | None
    inference_ms: float
    device: str
    model_info: dict[str, Any] = field(default_factory=dict)


def compute_min_patch_distances(
    patches: torch.Tensor,
    memory_bank: torch.Tensor,
    chunk_size: int = 512,
) -> torch.Tensor:
    """Compute exact Euclidean nearest-neighbor distance from each patch to memory bank.

    Uses chunked `torch.cdist` along the patch dimension to bound peak RAM/MPS memory
    while matching Phase 4's `torch.min(torch.cdist(patches, memory_bank), dim=1)` exactly.
    """
    if patches.ndim != 2 or memory_bank.ndim != 2:
        raise InferenceError(
            f"Expected 2D tensors for patches and memory_bank, got {tuple(patches.shape)} and {tuple(memory_bank.shape)}"
        )
    if patches.shape[1] != memory_bank.shape[1]:
        raise InferenceError(
            f"Embedding dim mismatch: patches={patches.shape[1]} vs memory_bank={memory_bank.shape[1]}"
        )
    if chunk_size <= 0:
        raise InferenceError(f"chunk_size must be positive, got {chunk_size}")

    n_patches = patches.shape[0]
    if n_patches <= chunk_size:
        dists = torch.cdist(patches, memory_bank)
        min_d, _ = torch.min(dists, dim=1)
        return min_d

    mins: list[torch.Tensor] = []
    for start in range(0, n_patches, chunk_size):
        end = min(start + chunk_size, n_patches)
        dists = torch.cdist(patches[start:end], memory_bank)
        md, _ = torch.min(dists, dim=1)
        mins.append(md)
    return torch.cat(mins, dim=0)


def apply_cc_min64(binary_mask: np.ndarray) -> tuple[np.ndarray, int]:
    """Keep only 8-connected components with area >= 64 pixels (Step 4.27 definition)."""
    mask_bool = binary_mask.astype(bool)
    if not mask_bool.any():
        return np.zeros_like(binary_mask, dtype=np.uint8), 0
    labeled, n_comp = label(mask_bool, structure=_CONN_8)
    if n_comp == 0:
        return np.zeros_like(binary_mask, dtype=np.uint8), 0
    sizes = np.bincount(labeled.ravel())[1:]
    keep = sizes >= _CC_MIN64_AREA
    kept_bool = keep[labeled - 1] & (labeled > 0)
    return kept_bool.astype(np.uint8), int(keep.sum())


def count_connected_components(binary_mask: np.ndarray) -> int:
    mask_bool = binary_mask.astype(bool)
    if not mask_bool.any():
        return 0
    _, n_comp = label(mask_bool, structure=_CONN_8)
    return int(n_comp)


class PatchCoreInferenceEngine:
    """Central PatchCore anomaly detection and localization engine."""

    def __init__(
        self,
        settings: BackendSettings | None = None,
        model_manager: PatchCoreModelManager | None = None,
        memory_bank_manager: PatchCoreMemoryBankManager | None = None,
        patch_chunk_size: int = 512,
    ) -> None:
        self.settings = settings or get_settings()
        self.model_manager = model_manager or PatchCoreModelManager(self.settings)
        self.memory_bank_manager = memory_bank_manager or PatchCoreMemoryBankManager(self.settings)
        self.patch_chunk_size = patch_chunk_size
        self._lock = threading.Lock()
        self._alt_cal_df: pd.DataFrame | None = None
        self._cal_cache: dict[tuple[str, str], CalibrationInfo] = {}

    def _load_alt_pixel_calibration_df(self) -> pd.DataFrame | None:
        if self._alt_cal_df is not None:
            return self._alt_cal_df
        csv_path = self.settings.calibration_dir / "alternative_pixel_calibration_15cat.csv"
        if not csv_path.is_file():
            return None
        self._alt_cal_df = pd.read_csv(csv_path)
        return self._alt_cal_df

    def _lookup_image_threshold_val_only(
        self, category: str, method: str = "global_pooled_p99"
    ) -> tuple[float | None, str | None]:
        """Load image-level threshold strictly from normal-validation artifacts."""
        cdir = self.settings.memory_bank_base_dir / category / "patchcore"

        # Load baseline p95 first (used directly by global_pooled_p99 and as a floor)
        p95_val: float | None = None
        p95_src: str | None = None
        for name in ("validation_thresholds.json", f"{category}_thresholds.json"):
            p = cdir / name
            if p.is_file():
                data = json.loads(p.read_text(encoding="utf-8"))
                if "image_threshold_95th" in data:
                    p95_val = float(data["image_threshold_95th"])
                    p95_src = str(p.name)
                    break

        # Load normal validation image scores CSV if available
        val_scores: np.ndarray | None = None
        csv_name: str | None = None
        for name in ("validation_image_scores.csv", f"{category}_val_scores.csv"):
            p = cdir / name
            if p.is_file():
                df = pd.read_csv(p)
                col = "anomaly_score" if "anomaly_score" in df.columns else ("image_score" if "image_score" in df.columns else None)
                if col and len(df) > 0:
                    val_scores = df[col].values.astype(np.float64)
                    csv_name = name
                    if p95_val is None:
                        p95_val = float(np.percentile(val_scores, 95.0))
                        p95_src = f"{name}:p95"
                    break

        if p95_val is None:
            return None, None

        if method == "img_bal_p99_cov95" and val_scores is not None:
            p99_val = float(np.percentile(val_scores, 99.0))
            return max(p95_val, p99_val), f"{csv_name}:p99"

        if method == "robust_med_2mad" and val_scores is not None:
            med = float(np.median(val_scores))
            mad = float(np.median(np.abs(val_scores - med))) * 1.4826
            robust_val = med + 3.5 * mad
            return max(p95_val, robust_val), f"{csv_name}:med+3.5mad"

        return p95_val, p95_src

    def _lookup_pixel_threshold_val_only(
        self, category: str, method: str
    ) -> tuple[float | None, str | None]:
        df = self._load_alt_pixel_calibration_df()
        if df is not None:
            sub = df[(df["category"] == category) & (df["method"] == method)]
            if len(sub) > 0:
                return float(sub["threshold"].iloc[0]), f"alternative_pixel_calibration_15cat.csv:{method}"

        if method == "global_pooled_p99":
            cdir = self.settings.memory_bank_base_dir / category / "patchcore"
            for name in ("validation_thresholds.json", f"{category}_thresholds.json"):
                p = cdir / name
                if p.is_file():
                    data = json.loads(p.read_text(encoding="utf-8"))
                    if "pixel_threshold_99th" in data:
                        return float(data["pixel_threshold_99th"]), str(p.name)
        return None, None

    def get_calibration_info(
        self, category: str, calibration_method: CalibrationMethod | None = None
    ) -> CalibrationInfo:
        method = calibration_method or self.settings.default_calibration_method
        if method not in SUPPORTED_CALIBRATION_METHODS:
            raise CalibrationLookupError(
                f"Unsupported calibration method {method!r}. Supported: {list(SUPPORTED_CALIBRATION_METHODS)}"
            )
        key = (category, method)
        if key in self._cal_cache:
            return self._cal_cache[key]

        img_thr, img_src = self._lookup_image_threshold_val_only(category, method)
        pix_thr, pix_src = self._lookup_pixel_threshold_val_only(category, method)
        info = CalibrationInfo(
            category=category,
            calibration_method=method,
            image_threshold=img_thr,
            pixel_threshold=pix_thr,
            image_threshold_source=img_src,
            pixel_threshold_source=pix_src,
            is_calibrated=(img_thr is not None and pix_thr is not None),
        )
        self._cal_cache[key] = info
        return info

    def _validate_args(
        self,
        category: str,
        calibration_method: str,
        post_processing: str,
    ) -> None:
        if category not in self.settings.supported_categories:
            raise InferenceError(
                f"Unknown category {category!r}. Supported: {list(self.settings.supported_categories)}"
            )
        if calibration_method not in SUPPORTED_CALIBRATION_METHODS:
            raise CalibrationLookupError(
                f"Unsupported calibration method {calibration_method!r}. "
                f"Supported: {list(SUPPORTED_CALIBRATION_METHODS)}"
            )
        if post_processing not in SUPPORTED_POST_PROCESSING_METHODS:
            raise InferenceError(
                f"Unsupported post_processing {post_processing!r}. "
                f"Supported: {list(SUPPORTED_POST_PROCESSING_METHODS)}"
            )

    def predict_tensor(
        self,
        x_batch: torch.Tensor,
        category: str,
        calibration_method: CalibrationMethod | None = None,
        post_processing: PostProcessingMethod | None = None,
    ) -> PatchCoreInferenceResult:
        """Run PatchCore inference on a preprocessed `[1, 3, H, W]` float32 tensor."""
        cal_method = calibration_method or self.settings.default_calibration_method
        pp_method = post_processing or self.settings.default_post_processing
        self._validate_args(category, cal_method, pp_method)

        if x_batch.ndim != 4 or x_batch.shape[0] != 1 or x_batch.shape[1] != 3:
            raise InferenceError(f"Expected input tensor [1, 3, H, W], got {tuple(x_batch.shape)}")

        img_h, img_w = int(x_batch.shape[2]), int(x_batch.shape[3])
        cal_info = self.get_calibration_info(category, cal_method)

        t0 = time.perf_counter()
        with self._lock:
            device = self.model_manager.get_device()
            memory_bank = self.memory_bank_manager.get_memory_bank(category, device=device)
            patches, (gh, gw) = self.model_manager.extract_patch_embeddings(x_batch)
            with torch.inference_mode():
                min_d = compute_min_patch_distances(
                    patches[0], memory_bank, chunk_size=self.patch_chunk_size
                )
                image_score = float(min_d.max().item())
                patch_map_t = min_d.view(gh, gw)
                up_t = F.interpolate(
                    patch_map_t.view(1, 1, gh, gw),
                    size=(img_h, img_w),
                    mode="bilinear",
                    align_corners=False,
                )
                patch_map_np = patch_map_t.detach().cpu().numpy().astype(np.float32)
                up_np = up_t[0, 0].detach().cpu().numpy()

        # Exact Phase 4 Gaussian smoothing (sigma=4.0)
        anomaly_map = gaussian_filter(up_np, sigma=self.settings.gaussian_sigma).astype(np.float32)

        if not np.isfinite(image_score) or not bool(np.isfinite(anomaly_map).all()):
            raise InferenceError("Inference produced non-finite anomaly scores or map.")

        binary_mask: np.ndarray | None = None
        post_processed_map: np.ndarray | None = None
        post_processed_mask: np.ndarray | None = None
        anomalous_pixel_pct: float | None = None
        cc_count: int | None = None

        if cal_info.pixel_threshold is not None:
            binary_mask = (anomaly_map > cal_info.pixel_threshold).astype(np.uint8)
            if pp_method == "cc_min64":
                post_processed_mask, cc_count = apply_cc_min64(binary_mask)
                post_processed_map = np.where(post_processed_mask == 1, anomaly_map, 0.0).astype(np.float32)
                anomalous_pixel_pct = float(100.0 * post_processed_mask.mean())
            else:
                cc_count = count_connected_components(binary_mask)
                anomalous_pixel_pct = float(100.0 * binary_mask.mean())

        if cal_info.image_threshold is not None:
            raw_anomalous = image_score > cal_info.image_threshold
            if raw_anomalous and pp_method == "cc_min64" and cc_count is not None:
                # Suppress borderline single-patch noise when no coherent >=64px defect region exists
                is_anomalous: bool | None = bool(
                    cc_count > 0 or image_score > (cal_info.image_threshold * 1.25)
                )
            else:
                is_anomalous = bool(raw_anomalous)
        else:
            is_anomalous = None

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        bank_shape = list(memory_bank.shape)
        model_info = {
            **self.model_manager.get_metadata(),
            "memory_bank_shape": bank_shape,
            "gaussian_sigma": self.settings.gaussian_sigma,
            "image_threshold_source": cal_info.image_threshold_source,
            "pixel_threshold_source": cal_info.pixel_threshold_source,
        }

        return PatchCoreInferenceResult(
            category=category,
            anomaly_score=image_score,
            image_threshold=cal_info.image_threshold,
            pixel_threshold=cal_info.pixel_threshold,
            is_anomalous=is_anomalous,
            calibration_method=cal_method,
            calibration_status="calibrated" if cal_info.is_calibrated else "uncalibrated",
            post_processing=pp_method,
            patch_grid_shape=(gh, gw),
            image_size=(img_h, img_w),
            patch_anomaly_map=patch_map_np,
            anomaly_map=anomaly_map,
            binary_mask=binary_mask,
            post_processed_map=post_processed_map,
            post_processed_mask=post_processed_mask,
            anomalous_pixel_pct=anomalous_pixel_pct,
            connected_components=cc_count,
            inference_ms=elapsed_ms,
            device=str(device),
            model_info=model_info,
        )

    def predict_pil(
        self,
        img: Image.Image,
        category: str,
        calibration_method: CalibrationMethod | None = None,
        post_processing: PostProcessingMethod | None = None,
    ) -> PatchCoreInferenceResult:
        x_batch = preprocess_pil_image(img, settings=self.settings)
        return self.predict_tensor(x_batch, category, calibration_method, post_processing)

    def predict_bytes(
        self,
        data: bytes,
        category: str,
        filename: str | None = None,
        calibration_method: CalibrationMethod | None = None,
        post_processing: PostProcessingMethod | None = None,
    ) -> PatchCoreInferenceResult:
        x_batch = preprocess_image_bytes(data, filename=filename, settings=self.settings)
        return self.predict_tensor(x_batch, category, calibration_method, post_processing)
