# Phase 5 – Step 5.7: PatchCore Inference Engine Report

## 1. Implementation (`app/backend/inference.py`)
Integrates `PatchCoreModelManager`, `PatchCoreMemoryBankManager`, and `preprocessing.py` into `PatchCoreInferenceEngine`.

### Exact Inference Algorithm (Matched to Phase 4 Cell 144)
1. Validate `category`, `calibration_method`, `post_processing`, and `[1, 3, H, W]` input tensor.
2. Load category memory bank `[K, 1536]` from CPU cache onto the active device (`mps`).
3. Extract `layer2` + `layer3` local-pooled patch embeddings (`[1, 2304, 1536]`, `48 × 48` grid) inside `torch.inference_mode()`.
4. Compute exact Euclidean nearest-neighbor distances via chunked `torch.cdist` (`chunk_size = 512`) to bound peak RAM/MPS memory.
5. **Image-level anomaly score:** `max(min_distances)`.
6. **Pixel-level anomaly map:** reshape `[48, 48]` → bilinear upsample `[384, 384]` → `scipy.ndimage.gaussian_filter(..., sigma=4.0)` (`float32`).
7. Apply validation-only thresholds (`global_pooled_p99` | `img_bal_p99_cov95` | `robust_med_2mad`) without reading any test files.
8. Optional post-processing: `none` (default) or `cc_min64` (8-connectivity, keeps components `>= 64 px`, raw `anomaly_map` preserved).

## 2. Calibration Lookup (Strictly Validation-Only)
- **Image threshold (`p95`):** Loaded from `validation_thresholds.json` / `<cat>_thresholds.json`. For `cable` (Step 4.13, no standalone JSON), computed strictly from `cable_val_scores.csv` (`2.646201`).
- **Pixel threshold (`global_pooled_p99` | `img_bal_p99_cov95` | `robust_med_2mad`):** Loaded from `alternative_pixel_calibration_15cat.csv` (validation-only).
- Missing calibration never invents thresholds — returns `calibration_status="uncalibrated"` and `is_anomalous=None`.

## 3. Output Dimensions & Performance
- `patch_anomaly_map`: `(48, 48)`, `float32`
- `anomaly_map`: `(384, 384)`, `float32` (finite-checked)
- Warm synthetic inference latency (`bottle`, `mps`): **`62.9 ms`**

## 4. Test Results
- `pytest -v tests/phase5/test_inference.py`: **`6 passed in 3.57s`**
  1. Chunked distance matches exact `torch.cdist` (`atol=1e-5`); perturbed vectors score strictly higher.
  2. Synthetic inference returns expected shapes, `float32` finite maps, exact `max(patch_map)` image score, and deterministic outputs.
  3. All 3 calibration methods resolve cleanly across `bottle`, `cable`, and `carpet`.
  4. Missing calibration returns `uncalibrated` cleanly.
  5. `cc_min64` removes `16 px` noise blob and retains `100 px` region while preserving raw map.
  6. Invalid category / calibration / post-processing rejected cleanly.

## 5. Files Created & Preservation
- `app/backend/inference.py`
- `tests/phase5/test_inference.py`
- `docs/phase5/PHASE5_INFERENCE_REPORT.md`
- Zero notebooks, checkpoints, memory banks, validation arrays, or calibration artifacts modified.
- Zero test images/masks loaded; zero API endpoints or batch inference implemented yet.
