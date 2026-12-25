# Phase 5 – Step 5.11: Batch Prediction API Report

## 1. Files Created or Modified
- **Modified:** `app/backend/routes/predictions.py` (added `POST /predict/batch`, shared `_validate_prediction_params()` and `_read_upload_bounded()` with `/predict`, added `_safe_filename()`)
- **Created:** `tests/phase5/test_batch_predictions.py`
- **Created:** `docs/phase5/PHASE5_BATCH_PREDICTION_REPORT.md`

## 2. Endpoint Details
- **Method & Path:** `POST /predict/batch` (`multipart/form-data`)
- **Form fields:**
  - `category` (required): shared MVTec AD category for all images in the request
  - `files` (required): list of `UploadFile` images (`1 <= len(files) <= max_batch_size`, default `16`)
  - `calibration_method` (optional): `global_pooled_p99` | `img_bal_p99_cov95` | `robust_med_2mad`
  - `post_processing` (optional): `none` | `cc_min64`
  - `include_heatmaps` (optional, default `true`)
  - `include_masks` (optional, default `true`)
- **Response schema:** `BatchPredictionResponse` (`total`, `succeeded`, `failed`, upload-ordered `results: list[BatchPredictionItem]`).

### Example `curl` Request
```bash
curl -X POST http://127.0.0.1:8000/predict/batch \
  -F "category=bottle" \
  -F "include_heatmaps=false" \
  -F "files=@img1.png" \
  -F "files=@img2.png"
```

## 3. Execution Strategy & Safety
- **Sequential MPS-safe execution:** Images are processed sequentially through the existing `PatchCoreInferenceEngine` to avoid MPS memory pressure and thread-safety conflicts.
- **Lazy loading & reuse:** Loads frozen `wide_resnet50_2` once (`load_count == 1`) and caches only the requested category's memory bank across the entire batch (`get_load_count("bottle") == 1`).
- **Bounded memory & cleanup:** Each upload is read in `1 MiB` chunks up to `max_upload_size_bytes`; every `UploadFile` is closed in `finally` even on early validation error.
- **Per-image error isolation:** Invalid/empty/oversized/spoofed/corrupted images and per-image inference/serialization errors return `status="error"` with `ErrorResponse` without discarding valid results from the rest of the batch.
- **Filename sanitization:** Strips directory components via `Path(raw_name).name`.

## 4. Test Results
- `pytest -v tests/phase5/test_batch_predictions.py`: **`6 passed in 3.70s`**
  1. Successful multi-image batch, order preservation, and base64 PNG decode.
  2. Empty batch (`422`), oversized batch (`400`), and invalid category (`400`) rejected.
  3. Per-image error isolation (`1` ok + `5` isolated errors: empty, spoofed, corrupt, oversized, inference failure).
  4. Omitting heatmaps/masks omits payloads and reduces response byte size.
  5. Uncalibrated results preserve `is_anomalous=None`.
  6. Real synthetic end-to-end batch test verifies `load_count == 1` and single-category bank reuse.
- `pytest -v tests/phase5/`: **`51 passed in 5.53s`** (zero regressions).

## 5. Known Limitations & Preservation
- Per-request batch shares one `category` (by design).
- Inference runs sequentially (no multi-GPU/parallel batching).
- Zero notebooks, checkpoints, memory banks, calibration files, validation arrays, preprocessing, inference engine, or schema definitions modified.
