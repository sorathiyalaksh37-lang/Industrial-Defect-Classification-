# Phase 7 – Step 7.4: Batch Inspection Test Report

> **Important Honesty Note:** All live backend `POST /predict/batch` tests passed using the **real PatchCore model on Apple Silicon MPS** with 5 real `bottle` images. Interactive React browser UI verification (`http://localhost:5173/inspect/batch`) remains **NOT VERIFIED** because Chrome remote debugging was unavailable in this session. Zero source files, notebooks, checkpoints, memory banks, thresholds, or `.env` files were modified.

---

## 1. Contract & Supported Behavior (Verified from Source)
- **Endpoint:** `POST /predict/batch` (`multipart/form-data`)
- **Shared parameters across the batch:** `category` (required), `calibration_method` (optional, default `global_pooled_p99`), `post_processing` (optional, default `none`), `include_heatmaps` (optional, default `true`), `include_masks` (optional, default `true`).
- **Uploaded images:** `files` (`1` to `max_batch_size=16`).
- **Per-image settings:** Not individually configurable — shared across the request.
- **Execution model:** Sequential on MPS; preserves upload order; isolates per-image errors without discarding valid results.

---

## 2. Representative 5-Image Batch (`bottle`, `global_pooled_p99`, `none`)

| Order | Submitted Name | Actual Path | Split / Defect Type | Size | Mode | Bytes |
| ---: | :--- | :--- | :--- | :---: | :---: | ---: |
| 1 | `val_good_009.png` | `data/raw/mvtec_anomaly_detection/bottle/train/good/009.png` | `validation/good` | `900×900` | RGB | `535,636` |
| 2 | `val_good_015.png` | `data/raw/mvtec_anomaly_detection/bottle/train/good/015.png` | `validation/good` | `900×900` | RGB | `531,030` |
| 3 | `broken_large_000.png` | `data/raw/mvtec_anomaly_detection/bottle/test/broken_large/000.png` | `test/broken_large` | `900×900` | RGB | `526,002` |
| 4 | `broken_small_000.png` | `data/raw/mvtec_anomaly_detection/bottle/test/broken_small/000.png` | `test/broken_small` | `900×900` | RGB | `542,362` |
| 5 | `contamination_000.png` | `data/raw/mvtec_anomaly_detection/bottle/test/contamination/000.png` | `test/contamination` | `900×900` | RGB | `529,339` |

*(Official test images used strictly for functional integration testing — not threshold tuning or benchmark claims.)*

---

## 3. Live Test Results (Uvicorn + HTTPX, Real PatchCore on `mps`)

### Before Batch (`GET /health`)
`backbone_loaded=False`, `cached_memory_banks=0`, `device="mps"`, `supported_categories_count=15`.

### Test A & B — Valid 5-Image Mixed Batch (Visuals ON) & Ordering
- **HTTP:** `200` | **Total HTTP time:** `1,888.6 ms` | **Payload:** `366.6 KB`
- **`total=5`, `succeeded=5`, `failed=0`** | **`order_preserved=True`**

| Filename | Split | Score | Img Thr | `is_anomalous` | Pixel % | `inference_ms` | Heatmap `(384×384 RGB)` | Mask `(384×384 L)` |
| :--- | :--- | ---: | ---: | :---: | ---: | ---: | :---: | :---: |
| `val_good_009.png` | `validation/good` | `1.6716` | `1.9020` | **`False`** | `0.48%` | `1,476.4` (cold) | PASS | PASS |
| `val_good_015.png` | `validation/good` | `1.7721` | `1.9020` | **`False`** | `1.66%` | `73.2` | PASS | PASS |
| `broken_large_000.png` | `test/broken_large` | `3.6203` | `1.9020` | **`True`** | `34.62%` | `65.3` | PASS | PASS |
| `broken_small_000.png` | `test/broken_small` | `2.9957` | `1.9020` | **`True`** | `4.70%` | `66.4` | PASS | PASS |
| `contamination_000.png` | `test/contamination` | `3.1287` | `1.9020` | **`True`** | `37.20%` | `66.2` | PASS | PASS |

### After Batch (`GET /health`)
`backbone_loaded=True`, `cached_memory_banks=1`, `device="mps"` (lazy loading & single-category bank reuse confirmed).

### Test C — Validation Checks
- **Missing `files`:** `HTTP 422` (**PASS**)
- **Invalid `category` (`invalid_cat`):** `HTTP 400`, `error_code=INFERENCE_ERROR` (**PASS**)

### Test D — Batch Size Limit (`max_batch_size=16`)
- **`17` uploaded files (`> 16`):** `HTTP 400`, `error_code=INFERENCE_ERROR` (**PASS**)

### Test E — Per-Image Error Isolation
- **Mixed batch (`valid.png`, `empty.png`, `bad.txt`):** `HTTP 200`, `total=3`, `succeeded=1`, `failed=2`:
  - `valid.png` → `status="ok"`, `error_code=None`
  - `empty.png` → `status="error"`, `error_code="INVALID_IMAGE"`
  - `bad.txt` → `status="error"`, `error_code="INVALID_IMAGE"`
- **PASS:** Individual invalid images did **not** discard the valid prediction.

---

## 4. Status Summary

| Area | Status |
| :--- | :---: |
| Test A: Valid 5-image mixed batch | **PASS** |
| Test B: Exact upload ordering | **PASS** |
| Test C: Validation (missing files, invalid category) | **PASS** |
| Test D: Batch size limit (`> 16` rejected) | **PASS** |
| Test E: Per-image error isolation | **PASS** |
| Lazy backbone & single-bank loading on MPS | **PASS** |
| Base64 heatmap & binary mask PNG decode | **PASS** |
| Interactive React browser UI (`/inspect/batch`) | **NOT VERIFIED** |

## 5. Issues & Preservation
- **No backend or PatchCore defects discovered.**
- **Preservation:** Zero Phase 1–6 source files, notebooks, checkpoints, memory banks, thresholds, or `.env` files modified. Temporary server stopped cleanly. Nothing committed or pushed to GitHub.
- **Step 7.4 Status:** **PARTIAL** (Backend batch workflow **PASS**; interactive browser UI **NOT VERIFIED** pending manual test or Chrome remote debugging).
