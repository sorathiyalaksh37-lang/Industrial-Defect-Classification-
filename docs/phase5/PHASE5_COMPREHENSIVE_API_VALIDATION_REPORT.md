# Phase 5 – Step 5.12: Comprehensive API Validation Report

## 1. Scope & Endpoints Audited
- `GET /health`
- `GET /categories`
- `POST /predict`
- `POST /predict/batch`
- Supporting modules: `config.py`, `model_manager.py`, `memory_bank_manager.py`, `preprocessing.py`, `inference.py`, `schemas.py`, `serializer.py`, `main.py`, `routes/`.

## 2. Verified Bug Found & Fixed
- **Issue:** In `app/backend/routes/predictions.py`, `_safe_filename()` used `Path(raw_name).name`, which strips POSIX `/` traversal (`../../etc/passwd.png`) but does **not** strip Windows backslash traversal (`..\\..\\evil.png`) on macOS/Linux.
- **Root cause:** `pathlib.Path` treats `\` as an ordinary filename character on POSIX systems.
- **Fix (minimal):** Normalize `raw_name.replace("\\", "/")` before calling `Path(...).name`.
- **Regression tests added:** `test_filename_traversal_sanitization_posix_and_windows` and `test_batch_sanitizes_traversal_filenames` in `tests/phase5/test_comprehensive_api.py`.

## 3. Security & Input Validation Findings
- Empty uploads, missing files (`422`), unsupported extensions, spoofed formats (e.g., WebP renamed `.png`), corrupted bytes, oversized uploads, and the `40 MP` pixel-count guard (`MAX_IMAGE_PIXELS_SAFE = 40_000_000`) all verified.
- Invalid categories, calibration methods, post-processing options, empty batches (`422`), and oversized batches (`> max_batch_size`) rejected cleanly without loading model weights.
- `ModelManagerError` and `MemoryBankError` return `503` `ErrorResponse` JSON without leaking local paths or Python tracebacks.
- Unexpected extra form fields are safely ignored.
- All `UploadFile` handles closed in `finally`; uploads read in bounded `1 MiB` chunks.

## 4. Model, Memory-Bank & Calibration Reliability
- Frozen `wide_resnet50_2` loads once lazily (`load_count == 1`), stays in `eval()` mode with `requires_grad=False`, and is reused across requests.
- Only the requested category's memory bank is loaded and cached on CPU (`cached_memory_banks == 1` after `bottle` requests).
- All 3 validation-only calibration strategies (`global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`) verified end-to-end on synthetic input; missing calibration returns `uncalibrated` with `is_anomalous=None`.
- Post-processing (`none`, `cc_min64`) preserves the raw anomaly map.

## 5. Live Local HTTP Smoke Test (Uvicorn + `httpx`, Synthetic Images)
- **`GET /health` (cold):** `HTTP 200`, `backbone_loaded=False`, `cached_memory_banks=0`, `device="mps"`.
- **`GET /categories`:** `HTTP 200`, `15` categories, `3` calibration methods.
- **`POST /predict` (`bottle`, first cold call with model + bank load):** `HTTP 200`, `anomaly_score=2.9352`, `image_threshold=1.9020`, `is_anomalous=True`, `1979.4 ms` (cold init), `device="mps"`, base64 heatmap returned (`15,764` chars).
- **`POST /predict/batch` (`bottle`, 2 images, no visuals):** `HTTP 200`, `total=2`, `succeeded=2`, `failed=0`.
- **`POST /predict` (invalid category):** `HTTP 400`, `{'error_code': 'INFERENCE_ERROR', 'message': 'Inference request could not be processed.', 'request_id': '...'}`.
- **`GET /health` (warm):** `HTTP 200`, `backbone_loaded=True`, `cached_memory_banks=1`.

## 6. Test Suite Results
- `pytest -v tests/phase5/`: **`58 passed, 0 failed, 0 skipped in 6.84s`**
  - `test_config.py` (7)
  - `test_model_manager.py` (7)
  - `test_memory_bank_manager.py` (6)
  - `test_preprocessing.py` (6)
  - `test_inference.py` (6)
  - `test_serializer.py` (4)
  - `test_main.py` (3)
  - `test_predictions.py` (6)
  - `test_batch_predictions.py` (6)
  - `test_comprehensive_api.py` (7 — added in Step 5.12)

## 7. Remaining Limitations & Assessment
- **Backend quality:** Ready for Phase 5 frontend integration and further hardening (development baseline, not production-certified).
- **`inference_timeout_sec`** is validated in `BackendSettings` but not yet actively enforced via an execution timeout wrapper.
- **CORS middleware** is intentionally disabled until an explicit origin allow-list is configured.
- **`RequestValidationError` (`422`)** uses FastAPI's default JSON body rather than `ErrorResponse` (kept to preserve existing contract).
- **Concurrency:** MPS inference is serialized with a `threading.Lock` rather than parallelized.
- **Not yet tested:** Load/stress testing under sustained high concurrency, multi-worker deployments, and CUDA hardware execution.

## 8. Preservation Confirmation
- Zero completed notebooks, checkpoints, memory banks, calibration artifacts, validation arrays, or schemas modified.
- Only `_safe_filename()` in `app/backend/routes/predictions.py` received a minimal security fix; new tests and report added.
