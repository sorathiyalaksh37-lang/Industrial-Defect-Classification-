# Phase 5 – Step 5.8: API Schemas and Response Serialization Report

## 1. Schemas Implemented (`app/backend/schemas.py`)
Pydantic v2 models matching `PatchCoreInferenceResult`:
- `ErrorResponse` — `error_code`, `message`, `request_id`
- `HealthResponse` — service status, device, `backbone_loaded`, `cached_memory_banks`, `supported_categories_count`
- `CategoryItem` / `CategoriesResponse` — category metadata, memory-bank & calibration availability, supported calibration & post-processing methods
- `CalibrationSchema` — enforces consistent `calibration_status` vs. `image_threshold`
- `HeatmapPayload` — `mime_type="image/png"`, `width`, `height`, `data_base64`, original `score_min` & `score_max`, `colormap="jet"`
- `MaskPayload` — grayscale binary PNG (`0`/`255`) base64 payload
- `ModelInfoPublic` — public metadata only (never exposes local paths or raw memory-bank tensors)
- `PredictionResponse` — full prediction contract; enforces `is_anomalous is None` when `image_threshold is None`
- `BatchPredictionItem` / `BatchPredictionResponse` — schema only (execution implemented later)

## 2. Serialization Architecture (`app/backend/serializer.py`)
- Converts NumPy scalars/arrays and PyTorch scalar tensors into native finite Python numbers (`SerializationError` on `NaN`/`Inf`).
- **Heatmap encoding:** Normalizes `score_map` strictly for PNG visualization (`cv2.COLORMAP_JET` → RGB PNG → base64) while preserving exact original `score_min` and `score_max` metadata.
- **Raw vs. post-processed separation:** `heatmap` holds the raw Gaussian-smoothed map; `post_processed_heatmap` (when `cc_min64` enabled) is scaled to the raw map's `score_min`/`score_max` for consistent visual comparison.
- **Non-mutating:** Never modifies the input `PatchCoreInferenceResult` or its arrays.
- **Security:** `_sanitize_model_info()` strips internal filesystem paths (`image_threshold_source`, `pixel_threshold_source`, etc.).

## 3. Test Results
- `pytest -v tests/phase5/test_serializer.py`: **`4 passed in 1.97s`**
  1. Full JSON round-trip + Pydantic validation + base64 PNG decode (`384×384` RGB) + no internal paths leaked.
  2. Uncalibrated result keeps `image_threshold=None`, `pixel_threshold=None`, `is_anomalous=None`, `binary_mask=None`.
  3. `NaN` anomaly score and `Inf` heatmap pixel rejected with `SerializationError`.
  4. `ErrorResponse` schema validation.

## 4. Files Created & Preservation
- `app/backend/schemas.py`
- `app/backend/serializer.py`
- `tests/phase5/test_serializer.py`
- `docs/phase5/PHASE5_SCHEMA_SERIALIZATION_REPORT.md`
- Zero notebooks, checkpoints, memory banks, calibration files, validation arrays, or inference scoring logic modified.
- Zero API endpoints or batch execution implemented yet.
