# Industrial Defect Classification & Anomaly Localization (MVTec AD)

An end-to-end **unsupervised industrial anomaly detection and pixel-level defect localization** system built with **PyTorch**, **PatchCore** (`wide_resnet50_2`), **FastAPI**, **React**, **TypeScript**, and **Vite** across all **15 MVTec AD categories**.

---

## 1. Real-World Problem Statement & Motivation
In manufacturing quality control, defective products are rare, diverse, and often impossible to collect in advance for supervised classification. Unsupervised anomaly detection learns **only from normal ("good") product images** and flags any structural, surface, or texture deviation—along with a pixel-level localization heatmap—without needing labeled defect examples during training.

## 2. Key Features
- **All 15 MVTec AD Categories Supported:** `10` Object categories (`bottle`, `cable`, `capsule`, `hazelnut`, `metal_nut`, `pill`, `screw`, `toothbrush`, `transistor`, `zipper`) and `5` Texture categories (`carpet`, `grid`, `leather`, `tile`, `wood`).
- **PatchCore Development Baseline:** Frozen ImageNet-pretrained `wide_resnet50_2` (`layer2` + `layer3`, `1536`-dim patch embeddings) + category-specific `1%` greedy k-center coreset memory banks (`391.51 MB` total).
- **Validation-Only Threshold Calibration:** Three configurable normal-only calibration strategies (`global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`) with `None` (`uncalibrated`) fallback when thresholds are missing.
- **FastAPI Backend (`app/backend/`):** `GET /health`, `GET /categories`, `POST /predict`, and sequential MPS-safe `POST /predict/batch` with per-image error isolation, base64 PNG heatmaps/masks, and `62` passing automated tests.
- **React + TypeScript + Vite Frontend (`app/frontend/`):** Dashboard, Single-Image Inspection (heatmap & binary mask tabs), and Batch Inspection (CSV/JSON export), built cleanly (`dist/` `448 KB`).

---

## 3. Dataset Summary (MVTec AD)
- **Categories:** `15` (`10` Object, `5` Texture)
- **Verified Counts:** `3,629` normal training images (`train/good/`), `467` normal test images, `1,258` defective test images (`5,354` total images), `1,258` pixel-level ground-truth masks.
- **Train/Validation Split (Phase 3):** Category-wise `80/20` split (`random_state=42`) on normal `train/good/` images only (`2,900` train / `729` validation, zero overlap). Official test sets are strictly excluded from memory-bank construction and threshold calibration.

---

## 4. Architecture & Technology Stack

```mermaid
flowchart LR
    UI["React + TS + Vite UI (:5173)"] -->|"multipart/form-data (CORS)"| API["FastAPI + Uvicorn (:8000)"]
    API --> Pre["Preprocessing (RGB 384x384, ImageNet norm)"]
    Pre --> MM["PatchCoreModelManager (Frozen WideResNet50_2, MPS/CPU)"]
    MM --> NN["Chunked cdist vs Category Memory Bank (.npy / .pt)"]
    BM["PatchCoreMemoryBankManager (Lazy CPU Cache)"] --> NN
    NN --> Post["Gaussian sigma=4.0 + Calibration + Optional cc_min64"]
    Post --> Ser["Base64 PNG Heatmaps/Masks + PredictionResponse JSON"]
    Ser --> UI
```

| Layer | Verified Stack |
| :--- | :--- |
| **ML & Inference** | Python `3.13.9`, PyTorch `2.16.0` (Apple Silicon `mps` / `cpu`), torchvision `0.29.2`, NumPy `2.5.5`, SciPy `1.18.1`, OpenCV `5.1.0`, Pillow `13.0.0`, scikit-learn `1.10.0` |
| **Backend API** | FastAPI `0.168.4`, Uvicorn `0.58.0`, Pydantic `2.14.4`, `python-multipart 0.0.37`, HTTPX `0.29.0`, Pytest `9.2.0` |
| **Frontend UI** | Node `v25.4.0`, React `19.3.1`, TypeScript `7.1.2`, Vite `8.4.6`, Tailwind CSS `4.3.5`, Axios `1.23.0`, React Router `7.18.8`, Recharts `3.11.3`, Lucide React `1.96.0` |

---

## 5. Model & Evaluation Methodology (Phase 4)
- **Preprocessing:** Convert to `RGB` → bilinear resize `384 × 384` → scale `[0, 1]` → ImageNet normalize (`mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`).
- **PatchCore Scoring:** `layer2` + `layer3` (`48 × 48` grid = `2,304` patches × `1536`-dim) → exact Euclidean nearest-neighbor distance against `1%` coreset memory bank (`128`-d random projection, `seed=42`). Image score = `max(min_distances)`; pixel map = bilinear upsample to `384 × 384` + Gaussian smooth (`sigma = 4.0`).
- **Exploratory Evaluation Summary (PatchCore vs. Baseline CNN Autoencoder):**
  - `bottle`: Image AUROC **`1.0000`** vs `0.8817` | Pixel AUROC **`0.9890`** vs `0.6165` | Pixel IoU **`0.3292`** vs `0.0635`
  - `cable`: Image AUROC **`0.9934`** vs `0.4567` | Pixel AUROC **`0.9851`** vs `0.4769` | Pixel IoU **`0.3724`** vs `0.0138`
  - **All 15 Categories (Category-Level Means, Exploratory):** Object (`10`): Image AUROC **`0.9850`**, Pixel AUROC **`0.9830`**, Pixel IoU **`0.3028`** | Texture (`5`): Image AUROC **`0.9976`**, Pixel AUROC **`0.9788`**, Pixel IoU **`0.1300`**.

---

## 6. Project Directory Structure

```text
Industrial-Defect-Classification-/
├── app/
│   ├── backend/                # FastAPI app, managers, preprocessing, inference, schemas, serializer, routes
│   └── frontend/               # React + TypeScript + Vite dashboard & inspection pages
├── docs/
│   ├── phase5/                 # Backend architecture, module, validation & benchmark reports
│   ├── phase6/                 # Frontend architecture & step reports
│   ├── phase7/                 # Integration audit, runtime, E2E, security, performance & deployment reports
│   └── FINAL_*.md              # Consolidated final architecture, model, API, testing & completion docs
├── notebooks/
│   ├── 01_dataset_exploration.ipynb
│   ├── 02_image_preprocessing.ipynb
│   └── 03_model_architecture.ipynb
├── tests/phase5/               # 62 automated pytest unit & integration tests
├── .env.example                # Backend environment variable template
├── requirements.txt            # ML dependencies
└── requirements-backend.txt    # Backend API & test dependencies
```

---

## 7. Installation & Running Locally

### Backend (FastAPI + Uvicorn)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pip install -r requirements-backend.txt

# Enable CORS for local Vite dev server (temporary process env or copy .env.example -> .env)
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173 \
  .venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000 --workers 1
```
- Swagger UI: `http://127.0.0.1:8000/docs` | Health: `http://127.0.0.1:8000/health` | Categories: `http://127.0.0.1:8000/categories`

### Frontend (React + Vite)
```bash
cd app/frontend
npm ci
npm run dev       # Dev server on http://localhost:5173
# Or production preview:
npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

### API Usage Examples
```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/categories
curl -X POST http://127.0.0.1:8000/predict \
  -F "category=bottle" \
  -F "calibration_method=global_pooled_p99" \
  -F "post_processing=none" \
  -F "file=@sample.png"
curl -X POST http://127.0.0.1:8000/predict/batch \
  -F "category=bottle" \
  -F "include_heatmaps=false" \
  -F "include_masks=false" \
  -F "files=@img1.png" \
  -F "files=@img2.png"
```

---

## 8. Testing & Performance Summary (Apple M4, `16 GB` RAM, `mps`)
- **Automated Backend Test Suite (`pytest -v tests/phase5/`):** **`62 passed, 0 failed, 0 skipped`**.
- **Frontend Production Build (`tsc -b && vite build`):** **`PASS`** (`2,343` modules, `448 KB` total `dist/`).
- **Live Latency (`bottle/train/good/009.png`):**
  - Cold startup to `/health`: `1,472.6 ms` | Cold first `/predict`: `1,450.5 ms` HTTP (`1,410.4 ms` inference).
  - Warm `/predict` (`n = 10`, visuals ON): **`82.3 ms`** mean HTTP (`62.6 ms` mean `inference_ms`).
  - Batch (`bs = 16`, visuals OFF): `1,159.8 ms` total (**`13.80 img/s`**, `13.2 KB` payload).
  - Memory stability (10 repeated calls): `286.10 MB` MPS allocated, `725.1 MB` peak RSS, `0.00e+00` score drift.

---

## 9. Deployment Status & Known Limitations
- **Development Complete & Local Demo Ready:** Verified locally on Apple Silicon MPS.
- **Not Publicly Production-Ready:** No authentication/rate limiting, runtime `inference_timeout_sec` is not enforced in-process, `HistoryPage` and `SettingsPage` are UI placeholders, interactive browser clicks remain unverified (`DevToolsActivePort` unavailable), and no Docker/cloud manifests are configured.

## 10. Documentation Index
- [Final Project Architecture](docs/FINAL_PROJECT_ARCHITECTURE.md)
- [Final Model Evaluation Summary](docs/FINAL_MODEL_EVALUATION_SUMMARY.md)
- [Final API Documentation](docs/FINAL_API_DOCUMENTATION.md)
- [Final Testing & Deployment Summary](docs/FINAL_TESTING_DEPLOYMENT_SUMMARY.md)
- [Known Limitations & Future Improvements](docs/KNOWN_LIMITATIONS_AND_FUTURE_IMPROVEMENTS.md)
- [Final Project Completion Report](docs/FINAL_PROJECT_COMPLETION_REPORT.md)
