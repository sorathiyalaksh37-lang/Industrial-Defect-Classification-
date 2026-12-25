# Phase 5 – Step 5.10: Single-Image Prediction API Report

## 1. Files Created or Modified
- **Created:** `app/backend/routes/predictions.py` (`POST /predict`)
- **Modified:** `app/backend/main.py` (registered `predictions_router` only)
- **Created:** `tests/phase5/test_predictions.py`
- **Created:** `docs/phase5/PHASE5_SINGLE_IMAGE_PREDICTION_REPORT.md`

## 2. Endpoint Details
- **Method & Path:** `POST /predict` (`multipart/form-data`)
- **Form fields:**
  - `category` (required): one of the 15 supported MVTec AD categories
  - `file` (required): `UploadFile` industrial image
  - `calibration_method` (optional): `global_pooled_p99` | `img_bal_p99_cov95` | `robust_med_2mad`
  - `post_processing` (optional): `none` | `cc_min64`
  - `include_heatmaps` (optional, default `true`)
  - `include_masks` (optional, default `true`)
- **Response schema:** `PredictionResponse` (JSON with base64 PNG heatmaps/masks, original `score_min`/`score_max`, calibrated thresholds, `is_anomalous`, device, timing, and sanitized `model_info`).

### Example `curl` Request
```bash
curl -X POST http://127.0.0.1:8000/predict \
  -F "category=bottle" \
  -F "calibration_method=global_pooled_p99" \
  -F "post_processing=none" \
  -F "file=@sample.png"
```

## 3. Validation & Lazy Loading
- **Bounded upload reading:** Reads `UploadFile` in `1 MiB` chunks up to `max_upload_size_bytes`; closes file in `finally`.
- Reuses `preprocessing.py` for extension, actual PIL format, dimension (`40 MP` guard), corruption, and non-finite checks.
- Reuses `app.state.inference_engine`, `model_manager`, and `memory_bank_manager` lazily: only loads the frozen `wide_resnet50_2` backbone once (`load_count == 1`) and caches only the requested category's memory bank.

## 4. Test Results
- `pytest -v tests/phase5/test_predictions.py`: **`6 passed in 3.59s`**
  - Mocked tests: valid schema + PNG decode + no path leakage, uncalibrated `is_anomalous=None`, invalid category/calibration/post-processing rejected, missing/empty/oversized/spoofed/corrupted uploads rejected, inference error handling.
  - Real synthetic end-to-end test: verified lazy loading, single-category cache (`["bottle"]`), and backbone reuse across 2 requests (`load_count == 1`).
- `pytest -v tests/phase5/`: **`45 passed in 4.46s`** (zero regressions).

## 5. Preservation & Scope Confirmation
- `/predict/batch` and frontend code intentionally not implemented yet.
- Zero notebooks, checkpoints, memory banks, calibration files, validation arrays, preprocessing, inference logic, schemas, or serializer modified.
