# Phase 5 – Final Backend Documentation (PatchCore FastAPI Service)

> **Status:** Complete Phase 5 backend development baseline (`Steps 5.1–5.14`). Not certified as production-ready without deployment hardening, worker-level timeouts, and real-world load testing.

---

## A. Backend Overview

This backend exposes our Phase 4 **PatchCore** anomaly-detection and localization pipeline over HTTP using **FastAPI**.

- **Why FastAPI:** Clean async HTTP handling, automatic Pydantic v2 validation, interactive OpenAPI/Swagger docs, and lightweight local execution.
- **How PatchCore works inside the backend:** It loads a frozen pretrained `wide_resnet50_2` backbone once, extracts local patch features from an uploaded image, compares each patch to a category-specific memory bank of normal examples, and produces:
  - an **image-level anomaly score** (largest nearest-neighbor distance),
  - a **pixel-level anomaly heatmap** (`384 × 384`, Gaussian-smoothed `sigma = 4.0`), and
  - a **normal/anomalous decision** using validation-only calibrated thresholds.
- **Supported categories (15 MVTec AD):**
  - **Objects (10):** `bottle`, `cable`, `capsule`, `hazelnut`, `metal_nut`, `pill`, `screw`, `toothbrush`, `transistor`, `zipper`
  - **Textures (5):** `carpet`, `grid`, `leather`, `tile`, `wood`

---

## B. Technology Stack (Verified Installed Versions)

| Component | Version | Role |
| :--- | :--- | :--- |
| Python | `3.13.9` | Runtime (`.venv`) |
| FastAPI | `0.168.4` | Web framework & OpenAPI docs |
| Uvicorn | `0.58.0` | ASGI server |
| Pydantic | `2.14.4` | Settings & request/response schemas |
| `python-multipart` | `0.0.37` | `multipart/form-data` image uploads |
| PyTorch | `2.16.0` | Backbone inference & distance math (`mps` / `cpu`) |
| torchvision | `0.29.2` | Pretrained `wide_resnet50_2` (`IMAGENET1K_V1`) |
| NumPy | `2.5.5` | Array operations & `.npy` memory banks |
| OpenCV (`opencv-python`) | `5.1.0` | Jet colormap heatmap rendering |
| SciPy | `1.18.1` | Gaussian smoothing & 8-connected components |
| Pillow | `13.0.0` | Safe image decoding, RGB conversion, PNG encoding |
| pandas | `3.1.2` | Reading validation-only calibration CSVs |
| pytest | `9.2.0` | Automated test suite |
| HTTPX | `0.29.0` | FastAPI `TestClient` & live HTTP smoke tests |

---

## C. Backend Architecture

```mermaid
flowchart LR
    Client["Client / React Frontend"] --> Main["main.py (FastAPI + Error Handlers)"]
    Main --> Health["routes/health.py (GET /health)"]
    Main --> Cats["routes/categories.py (GET /categories)"]
    Main --> Pred["routes/predictions.py (POST /predict, /predict/batch)"]
    Pred --> Engine["inference.py (PatchCoreInferenceEngine)"]
    Engine --> Pre["preprocessing.py (Validate, RGB 384x384, ImageNet norm)"]
    Engine --> MM["model_manager.py (Frozen WideResNet50_2, layer2+layer3)"]
    Engine --> BM["memory_bank_manager.py (Lazy CPU Cache: .npy / .pt)"]
    Engine --> Ser["serializer.py (Base64 PNG + Public JSON)"]
    Ser --> Schemas["schemas.py (Pydantic v2 Models)"]
```

| Module | Responsibility |
| :--- | :--- |
| `app/backend/config.py` | Centralized `BackendSettings`, env overrides (`IDC_*`), device selection (`cuda → mps → cpu`), opt-in CORS allow-list |
| `app/backend/model_manager.py` | Thread-safe lazy single-load manager for frozen `wide_resnet50_2` (`IMAGENET1K_V1`) with `layer2`+`layer3` hooks |
| `app/backend/memory_bank_manager.py` | Thread-safe lazy CPU cache for all 15 `.npy` / `.pt` banks (`[K, 1536]`, `float32`, finite check) |
| `app/backend/preprocessing.py` | Upload/format/size/40 MP validation, non-mutating RGB bilinear `384 × 384`, ImageNet normalization |
| `app/backend/inference.py` | Chunked Euclidean `torch.cdist`, image/pixel scoring, Gaussian `sigma=4.0`, val-only calibration, optional `cc_min64` |
| `app/backend/schemas.py` | Pydantic v2 schemas (`HealthResponse`, `CategoriesResponse`, `PredictionResponse`, `BatchPredictionResponse`, `ErrorResponse`) |
| `app/backend/serializer.py` | Finite-checked conversion to JSON + base64 PNG heatmaps/masks; strips internal filesystem paths |
| `app/backend/routes/health.py` | `GET /health` (never forces model loading) |
| `app/backend/routes/categories.py` | `GET /categories` (lists all 15 categories + calibration/post-processing options) |
| `app/backend/routes/predictions.py` | `POST /predict` and sequential MPS-safe `POST /predict/batch` with per-image error isolation |
| `app/backend/main.py` | `create_app()` factory, lazy lifespan, centralized `ErrorResponse` handlers, opt-in CORS |

---

## D. API Reference

### 1. `GET /health`
Returns service status without loading the backbone or memory banks.
```bash
curl http://127.0.0.1:8000/health
```
```json
{
  "status": "ok",
  "app_name": "Industrial Defect Classification API",
  "app_version": "0.1.0",
  "device": "mps",
  "backbone_loaded": false,
  "cached_memory_banks": 0,
  "supported_categories_count": 15
}
```

### 2. `GET /categories`
Lists all 15 supported categories, their types (`Object` / `Texture`), bank & calibration availability, and supported calibration/post-processing options.
```bash
curl http://127.0.0.1:8000/categories
```
Response matches `CategoriesResponse` (`categories`, `supported_calibration_methods`, `supported_post_processing_methods`).

### 3. `POST /predict`
Runs single-image inspection (`multipart/form-data`).
- **Required:** `category` (str), `file` (`UploadFile`)
- **Optional:** `calibration_method` (`global_pooled_p99` default | `img_bal_p99_cov95` | `robust_med_2mad`), `post_processing` (`none` default | `cc_min64`), `include_heatmaps` (`true`), `include_masks` (`true`)
- **Errors:** `400 INVALID_IMAGE`, `400 INVALID_CALIBRATION`, `400 INFERENCE_ERROR`, `422` missing required fields, `503 MODEL_UNAVAILABLE` / `MEMORY_BANK_UNAVAILABLE`, `500 SERIALIZATION_ERROR`
```bash
curl -X POST http://127.0.0.1:8000/predict \
  -F "category=bottle" \
  -F "calibration_method=global_pooled_p99" \
  -F "post_processing=none" \
  -F "file=@sample.png"
```
Returns `PredictionResponse` (`prediction_id`, `category`, `anomaly_score`, `image_threshold`, `pixel_threshold`, `is_anomalous`, `calibration_status`, `calibration_method`, `post_processing`, `anomalous_pixel_pct`, `connected_components`, `image_width`, `image_height`, `patch_grid_width`, `patch_grid_height`, `inference_ms`, `device`, `model_info`, optional `heatmap`, `post_processed_heatmap`, `binary_mask`, `post_processed_mask`).

### 4. `POST /predict/batch`
Runs sequential MPS-safe inspection on `1` to `max_batch_size` (`16`) images sharing one `category` (`multipart/form-data`).
- **Required:** `category` (str), `files` (list of `UploadFile`)
- **Optional:** `calibration_method`, `post_processing`, `include_heatmaps` (`true`), `include_masks` (`true`)
- **Per-image error isolation:** Invalid/corrupt/oversized individual images return `status: "error"` with an `ErrorResponse` object without discarding valid results.
```bash
curl -X POST http://127.0.0.1:8000/predict/batch \
  -F "category=bottle" \
  -F "include_heatmaps=false" \
  -F "include_masks=false" \
  -F "files=@img1.png" \
  -F "files=@img2.png"
```
Returns `BatchPredictionResponse` (`total`, `succeeded`, `failed`, upload-ordered `results`).

---

## E. Prediction Workflow

**Single-image:**
Upload (`1 MiB` bounded read) → Validation (size, extension, actual PIL format, `40 MP` guard) → Preprocessing (`RGB 384×384` bilinear + ImageNet norm) → Backbone feature extraction (`layer2` + `layer3`, `1536`-dim) → Chunked nearest-neighbor `torch.cdist` (`chunk_size = 512`) → Anomaly map (`48×48` → bilinear `384×384` → Gaussian `sigma = 4.0`) → Validation-only calibration lookup → Optional `cc_min64` post-processing → Base64 PNG serialization → `PredictionResponse` JSON.

**Batch:** Same pipeline executed sequentially per image, reusing the single loaded backbone and single cached category memory bank, with isolated per-item error handling and guaranteed `UploadFile.close()`.

---

## F. Calibration & Anomaly Decisions

Three validation-only pixel calibration candidates are supported:
- `global_pooled_p99` — default; 99th percentile over all normal validation pixels (lowest bootstrap variance).
- `img_bal_p99_cov95` — 95th percentile of per-image p99 values (reduces per-image FP spikes).
- `robust_med_2mad` — `median(per_img_p99) + 2 × 1.4826 × MAD` (similar FP reduction with tighter stability than `cov95`).

- **Image threshold (`p95`)** determines `is_anomalous` (`anomaly_score > image_threshold`).
- **Pixel threshold** produces the binary mask (`anomaly_map > pixel_threshold`) and `anomalous_pixel_pct`.
- **Uncalibrated fallback:** Missing calibration never invents thresholds — returns `calibration_status: "uncalibrated"` and `is_anomalous: null`.

---

## G. Heatmap & Mask Response

- `heatmap` and `post_processed_heatmap` are base64-encoded RGB PNGs rendered with OpenCV `COLORMAP_JET`.
- Visualization scaling uses `score_min` and `score_max` metadata (included in JSON) so numerical range information is preserved. `post_processed_heatmap` shares the raw map's `score_min`/`score_max` for consistent visual comparison.
- `binary_mask` and `post_processed_mask` are grayscale PNGs (`0` = normal, `255` = above pixel threshold).
- Set `include_heatmaps=false` and `include_masks=false` for compact responses (~`20×` smaller payload).

---

## H. Installation & Setup Guide

```bash
# 1. Create & activate virtual environment (Python 3.13.9 tested)
python3 -m venv .venv
source .venv/bin/activate

# 2. Install ML + backend dependencies
pip install -r requirements.txt
pip install -r requirements-backend.txt

# 3. Optional environment configuration
cp .env.example .env
# Edit IDC_DEVICE (auto | mps | cpu | cuda) and IDC_CORS_ALLOW_ORIGINS if needed
```

**Required local artifacts (gitignored):**
- Pretrained cache: `~/.cache/torch/hub/checkpoints/wide_resnet50_2-95faca4d.pth` (`131.82 MB`)
- Memory banks (`15` categories, `391.51 MB` total): `results/metrics/model_architecture/<category>/patchcore/` (`.npy` for 11 categories; `.pt` for `cable`, `hazelnut`, `carpet`, `leather`)
- Calibration CSV: `results/metrics/model_architecture/patchcore_calibration_analysis/alternative_pixel_calibration_15cat.csv`

---

## I. Running the Backend Locally

```bash
.venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000
```

- **Backend URL:** `http://127.0.0.1:8000`
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`
- **Checks:** `curl http://127.0.0.1:8000/health` | `curl http://127.0.0.1:8000/categories`
- **Stop:** Press `Ctrl+C`.

---

## J. Frontend Integration Handoff (React)

- Use `FormData` (`multipart/form-data`) without manually setting `Content-Type` (let the browser set the boundary).
- Decode base64 PNGs as `<img src={`data:${heatmap.mime_type};base64,${heatmap.data_base64}`} />`.
- Handle `is_anomalous === null` as **"Uncalibrated"** rather than `"Normal"`.
- In `/predict/batch`, inspect each item's `status` (`"ok"` vs `"error"`) and display `error.message` for failed items.
- **CORS:** Set explicit origins in `.env`, e.g.:
  ```env
  IDC_CORS_ALLOW_ORIGINS=http://localhost:5173
  ```
  Wildcard `*` is rejected by `BackendSettings`.

---

## K. Performance Benchmarks (Apple Silicon `mps`, Step 5.13)

Measured with real `uvicorn` + `httpx` and synthetic `384 × 384` RGB PNGs (not universal production guarantees):
- **Cold startup to `/health`:** `1,436.1 ms`
- **First cold `bottle` prediction:** `1,976.4 ms` HTTP
- **Warm `bottle` prediction (`n = 5`):** `79.8 ms` mean HTTP
- **Stage breakdown (warm):** feature extraction `39.12 ms` | NN scoring + upsampling `20.49 ms` | Gaussian smooth `1.59 ms` | PNG serialization `6.17 ms`
- **Peak RSS:** `782.5 MB`

| Batch | Visuals | Total time | Average/image |
| ---: | :---: | ---: | ---: |
| 1 | OFF | 66.7 ms | 66.7 ms |
| 2 | OFF | 134.3 ms | 67.1 ms |
| 4 | OFF | 260.6 ms | 65.2 ms |
| 8 | OFF | 516.1 ms | 64.5 ms |
| 16 | OFF | 1,039.9 ms | 65.0 ms |
| 1 | ON | 75.6 ms | 75.6 ms |
| 2 | ON | 141.1 ms | 70.5 ms |
| 4 | ON | 299.0 ms | 74.8 ms |

---

## L. Limitations & Production Readiness

- Runtime `inference_timeout_sec` is **not** actively enforced in-process (PyTorch/MPS kernels cannot be safely force-cancelled). Use process-level worker supervision in production.
- CORS requires explicit origins (`IDC_CORS_ALLOW_ORIGINS`).
- High-concurrency load testing, multi-worker deployment, and CUDA execution have **not** been tested.
- Deployment infrastructure (Docker/CI/auth) and frontend UI are not yet implemented.
