# Phase 5 – Step 5.1: Backend Architecture and Environment Audit

> **Status:** Audit and planning only. Zero backend endpoints created, zero packages installed/upgraded, and zero existing notebooks, checkpoints, memory banks, or calibration files modified.

---

## 1. Repository Structure

| Path | Current State | Role in Phase 5 |
| :--- | :--- | :--- |
| `notebooks/01_dataset_exploration.ipynb` | Completed (Phase 1–2) | Reference only (do not modify) |
| `notebooks/02_image_preprocessing.ipynb` | Completed (Phase 3) | Reference only (do not modify) |
| `notebooks/03_model_architecture.ipynb` | Completed (Phase 4, 167 cells) | Source of verified PatchCore inference logic |
| `src/` | Empty placeholder files (`__init__.py`, `dataset.py`, `preprocessing.py`, `models.py`, `train.py`, `predict.py`, `evaluation.py`) | Reusable Python modules (optional extract target) |
| `app/backend/` | Empty directory | FastAPI service implementation target |
| `app/frontend/` | Empty directory | React/UI frontend target (later step) |
| `configs/` | Empty directory | YAML/JSON backend & calibration config |
| `tests/` | Empty directory | Unit & FastAPI integration tests |
| `models/checkpoints/` | `bottle/best_model.pth`, `cable/best_model.pth` | Autoencoder baselines (preserved, not served) |
| `results/metrics/model_architecture/<cat>/patchcore/` | Complete for all 15 categories | Memory banks, configs, thresholds, calibration archives |
| `requirements.txt` | Lists ML packages only | Missing FastAPI/Uvicorn/Pydantic/multipart dependencies |

---

## 2. PatchCore Artifact Audit (All 15 MVTec AD Categories)

All **15** memory banks exist, contain **only finite `float32` values**, and match the **`1536`-dimensional** `wide_resnet50_2` (`layer2` + `layer3`) feature extractor.

| Category | Format | Path (`results/metrics/model_architecture/...`) | Shape | Dtype | Size (MB) | Finite | Config JSON | Separate Threshold JSON |
| :--- | :---: | :--- | :---: | :---: | ---: | :---: | :---: | :---: |
| `bottle` | `.npy` | `bottle/patchcore/memory_bank.npy` | `(3848, 1536)` | `float32` | 22.55 | Yes | Yes | Yes |
| `cable` | `.pt` | `cable/patchcore/cable_patchcore_memory_bank.pt` | `(4124, 1536)` | `torch.float32` | 24.17 | Yes | Yes | **No** (see note) |
| `capsule` | `.npy` | `capsule/patchcore/memory_bank.npy` | `(4032, 1536)` | `float32` | 23.63 | Yes | Yes | Yes |
| `hazelnut` | `.pt` | `hazelnut/patchcore/hazelnut_patchcore_memory_bank.pt` | `(7188, 1536)` | `torch.float32` | 42.12 | Yes | Yes | Yes |
| `metal_nut` | `.npy` | `metal_nut/patchcore/memory_bank.npy` | `(4055, 1536)` | `float32` | 23.76 | Yes | Yes | Yes |
| `pill` | `.npy` | `pill/patchcore/memory_bank.npy` | `(4908, 1536)` | `float32` | 28.76 | Yes | Yes | Yes |
| `screw` | `.npy` | `screw/patchcore/memory_bank.npy` | `(5898, 1536)` | `float32` | 34.56 | Yes | Yes | Yes |
| `toothbrush` | `.npy` | `toothbrush/patchcore/memory_bank.npy` | `(1106, 1536)` | `float32` | 6.48 | Yes | Yes | Yes |
| `transistor` | `.npy` | `transistor/patchcore/memory_bank.npy` | `(3917, 1536)` | `float32` | 22.95 | Yes | Yes | Yes |
| `zipper` | `.npy` | `zipper/patchcore/memory_bank.npy` | `(4424, 1536)` | `float32` | 25.92 | Yes | Yes | Yes |
| `carpet` | `.pt` | `carpet/patchcore/carpet_patchcore_memory_bank.pt` | `(5161, 1536)` | `torch.float32` | 30.24 | Yes | Yes | Yes |
| `grid` | `.npy` | `grid/patchcore/memory_bank.npy` | `(4861, 1536)` | `float32` | 28.48 | Yes | Yes | Yes |
| `leather` | `.pt` | `leather/patchcore/leather_patchcore_memory_bank.pt` | `(4516, 1536)` | `torch.float32` | 26.46 | Yes | Yes | Yes |
| `tile` | `.npy` | `tile/patchcore/memory_bank.npy` | `(4239, 1536)` | `float32` | 24.84 | Yes | Yes | Yes |
| `wood` | `.npy` | `wood/patchcore/memory_bank.npy` | `(4539, 1536)` | `float32` | 26.60 | Yes | Yes | Yes |

- **Total memory bank disk size:** **`391.51 MB`**
- **Pretrained weights cache:** `~/.cache/torch/hub/checkpoints/wide_resnet50_2-95faca4d.pth` (**`131.82 MB`**, verified present)
- **Schema inconsistency notes:**
  - 4 early categories (`cable`, `hazelnut`, `carpet`, `leather`) store memory banks as `.pt`; 11 later categories store `memory_bank.npy`.
  - `cable` lacks a standalone `cable_thresholds.json` (its scalar `p95` image and `p99` pixel thresholds sit inside `cable_test_image_metrics.json` / `cable_test_pixel_metrics.json`).
  - Unified pixel threshold values for all 15 categories and all 6 calibration strategies are available in `results/metrics/model_architecture/patchcore_calibration_analysis/alternative_pixel_calibration_15cat.csv`.

---

## 3. Environment Audit

- **Python:** `3.13.9` (`.venv`)
- **Hardware:** `CUDA = False` | **`MPS = True`** | `CPU` fallback available

| Package | Installed Version | Status |
| :--- | :--- | :---: |
| `torch` | `2.16.0` | Installed |
| `torchvision` | `0.29.2` | Installed |
| `numpy` | `2.5.5` | Installed |
| `pandas` | `3.1.2` | Installed |
| `scikit-learn` | `1.10.0` | Installed |
| `scipy` | `1.18.1` | Installed |
| `opencv-python` | `5.1.0` | Installed |
| `pillow` | `13.0.0` | Installed |
| `fastapi` | — | **MISSING** |
| `uvicorn` | — | **MISSING** |
| `pydantic` | — | **MISSING** |
| `python-multipart` | — | **MISSING** (required for `UploadFile`) |
| `httpx` | — | **MISSING** (required for FastAPI `TestClient`) |
| `pytest` | — | **MISSING** |

No version conflicts were observed among currently installed ML packages.

---

## 4. Existing Inference Pipeline Audit

Source of truth: `notebooks/03_model_architecture.ipynb` (Cell 144, Step 4.21).
- **Reusable logic:** `get_preferred_device()`, `preprocess_patchcore_image()`, `load_patchcore_backbone()`, `cleanup_memory()`, `CATEGORY_TYPE_MAP`, `ALL_15_CATEGORIES`.
- **Image preprocessing:** Convert to RGB → bilinear resize `384 × 384` → float32 scale `[0, 1]` → ImageNet normalize (`mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`).
- **Backbone:** Frozen `wide_resnet50_2(weights=Wide_ResNet50_2_Weights.IMAGENET1K_V1)` in `eval()` mode, forward hooks on `layer2` (`[B, 512, 48, 48]`) and `layer3` (`[B, 1024, 24, 24]`).
- **Feature embedding:** `avg_pool2d(kernel_size=3, stride=1, padding=1)` on both → bilinear upsample `layer3` to `48×48` → concatenate → reshape `[2304, 1536]`.
- **Scoring:** `torch.cdist(patches, memory_bank)` → per-patch `min` distance.
  - **Image anomaly score:** `max(min_distances)`.
  - **Pixel anomaly map:** reshape `[1, 1, 48, 48]` → bilinear upsample `384 × 384` → `gaussian_filter(..., sigma=4.0)` (`float32`).
- **Calibration:** Category-specific image `p95` and pixel threshold (`global_pooled_p99`, `img_bal_p99_cov95`, or `robust_med_2mad`).

---

## 5. Proposed Backend Architecture (`app/backend/`)

1. **Config Loader (`config.py`)** — Centralize paths, device preference, category registry, allowed calibration strategies, upload size/MIME limits, and CORS settings.
2. **Model Manager (`model_manager.py`)** — Load frozen `wide_resnet50_2` **once** during FastAPI lifespan startup, register `layer2`/`layer3` hooks, run under `torch.no_grad()`.
3. **Memory-Bank Manager (`memory_bank_manager.py`)** — Abstract `.pt` and `.npy` loading seamlessly, validate `(K, 1536)` shape and finite values, keep banks cached in memory (with optional LRU mode).
4. **Preprocessing Service (`preprocessing.py`)** — Decode uploaded bytes safely via PIL, validate format/size, apply exact `384 × 384` RGB bilinear + ImageNet normalization.
5. **PatchCore Inference Service (`inference.py`)** — Extract embeddings, compute `torch.cdist` nearest-neighbor distances, return image score, `384 × 384` anomaly map, and timing breakdown.
6. **Calibration Service (`calibration.py`)** — Look up category-specific image `p95` and configurable pixel threshold (`global_pooled_p99` | `img_bal_p99_cov95` | `robust_med_2mad`) from a unified read-only registry.
7. **Post-Processing Service (`postprocessing.py`)** — Optional, off by default (`none` | `cc_min64` using 8-connectivity).
8. **Response Serializer (`schemas.py` & `serializer.py`)** — Pydantic models + optional base64 PNG heatmap/overlay/mask encoding.
9. **API Routes & Error Handling (`main.py`, `routes.py`, `exceptions.py`)** — Structured logging, request IDs, `400`/`413`/`415`/`422`/`503` JSON error responses.

---

## 6. Proposed API Endpoints (Not Implemented Yet)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service status, active device (`cuda`/`mps`/`cpu`), backbone loaded flag, cached category count |
| `GET` | `/categories` | List all 15 supported categories, types (`Object`/`Texture`), memory bank stats, available calibration strategies |
| `POST` | `/predict` | Single-image inspection (`file`, `category`, `calibration_strategy`, optional `post_processing`, `include_visuals`) |
| `POST` | `/predict/batch` | Multi-image sequential inspection with bounded max batch size (prevents MPS OOM) |

**Planned `POST /predict` response fields:** `prediction_id`, `category`, `prediction` (`normal`/`defective`), `anomaly_score`, `image_threshold`, `pixel_threshold`, `calibration_strategy`, `post_processing`, `anomalous_pixel_pct`, `connected_components`, `inference_ms`, `model_info` (backbone, weights, bank shape), and optional `heatmap_base64` / `overlay_base64` / `binary_mask_base64`.

---

## 7. Hardware & Resource Strategy
- **Device priority:** `cuda` → `mps` → `cpu` (env override `INFERENCE_DEVICE`).
- **Backbone loaded once** at startup; **memory banks loaded once** (`391.51 MB` total, fits comfortably on Apple Silicon unified memory).
- **Concurrency:** Guard MPS/GPU inference with an `asyncio.Lock` (or single-worker inference queue) because PyTorch MPS is not reliably thread-safe under concurrent writes.

---

## 8. Risks & Unresolved Decisions
1. **Missing dependencies:** Install `fastapi`, `uvicorn`, `pydantic`, `python-multipart`, `httpx`, `pytest` before Step 5.2 implementation.
2. **Visual payload format decision:** Decide between base64 PNGs inside JSON vs. separate image URLs / optional `include_visuals=false` flag to keep latency and payload size low.
3. **Default calibration strategy decision:** Choose which of the three validated normal-only pixel strategies (`global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`) is the API default while keeping all three selectable.
4. **Unified threshold registry:** Build a read-only loader or exported JSON config so `cable` does not require reading `cable_test_pixel_metrics.json` at runtime.

---

## 9. Recommended Implementation Order
1. **Step 5.2:** Install FastAPI/Uvicorn/Pydantic/multipart/pytest and create `configs/backend_config.yaml` + unified read-only threshold registry.
2. **Step 5.3:** Implement `config.py`, `model_manager.py`, `memory_bank_manager.py`, `preprocessing.py`, `calibration.py`, `postprocessing.py`, and `inference.py`.
3. **Step 5.4:** Implement Pydantic schemas, FastAPI routes (`/health`, `/categories`, `/predict`, `/predict/batch`), and error handling.
4. **Step 5.5:** Add unit & integration tests under `tests/` and verify predictions match notebook outputs numerically.
5. **Step 5.6:** Performance benchmarking, Docker/deployment docs, and frontend handoff.
