# Final Project Architecture

## 1. End-to-End Architecture

```mermaid
flowchart TB
    subgraph Dev["Offline Development & Calibration (Phases 1-4)"]
        DS["MVTec AD Dataset (15 Categories, 5,354 Images)"] --> Split["80/20 Normal-Only Split (2,900 Train / 729 Val, seed=42)"]
        Split --> Ext["Frozen WideResNet50_2 (layer2 + layer3, 1536-dim)"]
        Ext --> Coreset["1% Greedy k-Center Coreset (128-d proj, seed=42)"]
        Coreset --> Banks["15 Category Memory Banks (391.51 MB: 11 .npy, 4 .pt)"]
        Split --> ValScores["Normal Validation Pixel Archive (410.08 MB, float32)"]
        ValScores --> Cal["Val-Only Thresholds (p95 img, p99 / cov95 / 2MAD pixel)"]
    end

    subgraph Runtime["Runtime Serving (Phases 5-6)"]
        React["React + TS + Vite Frontend (:5173)"] -->|"multipart/form-data"| FastAPI["FastAPI + Uvicorn (:8000)"]
        FastAPI --> Pre["preprocessing.py (Validate, RGB 384x384, ImageNet norm)"]
        Pre --> Engine["PatchCoreInferenceEngine (mps / cpu)"]
        Banks -.->|"Lazy CPU Cache"| Engine
        Cal -.->|"Lookup"| Engine
        Engine --> Ser["serializer.py (Base64 PNG Jet Heatmap + Mask + JSON)"]
        Ser --> React
    end
```

---

## 2. Offline Development vs. Runtime Inference

| Phase | Operations Performed |
| :--- | :--- |
| **Offline Development (Phases 1–4)** | Dataset verification (`01_dataset_exploration.ipynb`), `80/20` normal-only split (`02_image_preprocessing.ipynb`), feature extraction on `train/good/`, `1%` greedy k-center coreset construction, normal validation pixel archive (`validation_pixel_scores.npy`), validation-only threshold calibration, exploratory test evaluation (`03_model_architecture.ipynb`). |
| **Runtime Inference (Phases 5–6)** | Upload validation (`10 MB`, `40 MP`, PIL format check), `384 × 384` RGB bilinear + ImageNet normalization, lazy backbone load (`wide_resnet50_2` once), lazy per-category memory bank load (`.npy`/`.pt`), chunked `torch.cdist`, `max` image score, `384 × 384` Gaussian smoothing (`sigma=4.0`), threshold lookup, optional `cc_min64` filtering, and base64 PNG serialization. |

---

## 3. Backend Request-Response & Resource Management
- **Lazy Initialization:** `create_app()` wires `BackendSettings`, `PatchCoreModelManager`, `PatchCoreMemoryBankManager`, and `PatchCoreInferenceEngine` onto `app.state` without loading weights or banks at startup (`backbone_loaded=False`, `cached_memory_banks=0`).
- **Backbone Management:** `PatchCoreModelManager` loads `wide_resnet50_2(IMAGENET1K_V1)` **once** under a `threading.Lock`, sets `eval()` and `requires_grad=False`, and extracts `layer2` + `layer3` inside `torch.inference_mode()`.
- **Memory-Bank Management:** `PatchCoreMemoryBankManager` lazily loads and caches validated `[K, 1536]` `float32` tensors on CPU (`torch.load(..., map_location="cpu", weights_only=True)` for `.pt`; `np.load()` for `.npy`), transferring only the requested category to `mps`/`cpu` during inference.
- **Single-Image vs. Batch Flow:**
  - `POST /predict`: Validates upload → runs `engine.predict_bytes()` → serializes `PredictionResponse`.
  - `POST /predict/batch`: Validates shared `category` and `1 <= len(files) <= 16` → iterates **sequentially** on MPS to avoid memory spikes or concurrent MPS access issues → isolates per-image validation/inference errors into `BatchPredictionItem(status="error")` without losing valid results.

---

## 4. Frontend Communication (`app/frontend/`)
- `src/api/client.ts` configures Axios against `VITE_API_BASE_URL` (`http://127.0.0.1:8000`) with `30,000 ms` timeout and `X-Request-ID` header.
- `DashboardPage` polls `GET /health` (`30s` interval) and fetches `GET /categories` once on mount.
- `SingleInspectionPage` (`POST /predict`) defaults `include_heatmaps=true, include_masks=true` and renders `Heatmap` / `Binary Mask` / post-processed tabs in `AnomalyVisualization.tsx`.
- `BatchInspectionPage` (`POST /predict/batch`) defaults `include_heatmaps=false, include_masks=false` for compact payloads and provides CSV/JSON export.
