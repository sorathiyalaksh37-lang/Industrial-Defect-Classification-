<div align="center">

# Industrial Defect Classification & Anomaly Localization

**End-to-End Unsupervised Visual Anomaly Detection on MVTec AD with PatchCore, FastAPI, and React**

[![Python](https://img.shields.io/badge/Python-3.13.9-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.16.0_(MPS%2FCPU)-EE4C2C?logo=pytorch&logoColor=white)](https://pytorch.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.168.4-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.1.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Backend_Tests-62%2F62_Passing-2EA44F)](#testing--performance)

[Features](#key-features) • [Architecture](#system-architecture) • [Benchmark Results](#model--evaluation-results) • [Quick Start](#quick-start) • [API Reference](#api-reference) • [Documentation](#documentation-index)

</div>

---

## Overview

In real-world manufacturing, defective samples are rare, unpredictable, and expensive to label in advance. **Unsupervised industrial anomaly detection** solves this by learning strictly from **normal ("good") product images** and flagging any structural, surface, or texture deviation—complete with a pixel-level localization heatmap—without requiring defect labels during training.

This repository delivers a complete, tested, full-stack inspection platform covering all **15 categories of the MVTec Anomaly Detection (MVTec AD) dataset**:
- **10 Object Categories:** `bottle`, `cable`, `capsule`, `hazelnut`, `metal_nut`, `pill`, `screw`, `toothbrush`, `transistor`, `zipper`
- **5 Texture Categories:** `carpet`, `grid`, `leather`, `tile`, `wood`

---

## Key Features

- **PatchCore Anomaly Detection (`wide_resnet50_2`):** Uses frozen ImageNet-pretrained `layer2` + `layer3` features (`1536`-dim patch embeddings at `384 × 384`) paired with category-specific `1%` greedy k-center coreset memory banks (`391.51 MB` total across all 15 categories).
- **Zero Test-Set Leakage:** Trained and calibrated strictly on normal `train/good/` images (`2,900` train / `729` validation via deterministic `80/20` split, `random_state=42`). Official test images (`467` normal, `1,258` defective) were reserved exclusively for held-out evaluation.
- **Validation-Only Threshold Calibration:** Supports `global_pooled_p99`, `img_bal_p99_cov95`, and `robust_med_2mad`, plus optional `cc_min64` connected-component post-processing and safe `uncalibrated` (`null` decision) fallback.
- **FastAPI Inference Service (`app/backend/`):** Lazy-loaded backbone & memory-bank caching, bounded `10 MB` upload validation, path-traversal sanitization, per-image error isolation in batch mode, and base64 PNG heatmaps/masks.
- **Interactive React + TypeScript UI (`app/frontend/`):**
  - **Dashboard:** Live backend health, device status (`MPS` / `CPU`), and category availability.
  - **Single Inspection:** Drag-and-drop upload, calibration/post-processing controls, anomaly score gauge, and interactive heatmap/mask overlays.
  - **Batch Inspection:** Up to `16` images per batch with sortable/filterable results table, per-item detail modal, and CSV/JSON export.
  - **Inspection History:** Automatically persists single and batch scan results locally in browser `localStorage` with search, filters, full metadata, saved heatmaps/masks, and JSON export.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + TypeScript + Vite (:5173)"] -->|"multipart/form-data (CORS)"| API["FastAPI + Uvicorn (:8000)"]
    API --> Pre["Image Preprocessing (RGB 384×384, ImageNet Norm)"]
    Pre --> MM["PatchCoreModelManager (Frozen WideResNet50_2, MPS/CPU)"]
    MM --> NN["Exact Nearest-Neighbor Search (Chunked cdist)"]
    BM["PatchCoreMemoryBankManager (15 Categories, Lazy Cache)"] --> NN
    NN --> Post["Gaussian Smooth (σ=4.0) + Calibration + Optional cc_min64"]
    Post --> Ser["Base64 PNG Heatmaps/Masks + PredictionResponse JSON"]
    Ser --> UI
```

| Layer | Stack |
| :--- | :--- |
| **ML & Inference** | Python `3.13.9`, PyTorch `2.16.0` (`mps` / `cpu`), torchvision `0.29.2`, NumPy `2.5.5`, SciPy `1.18.1`, OpenCV `5.1.0`, Pillow `13.0.0`, scikit-learn `1.10.0` |
| **Backend API** | FastAPI `0.168.4`, Uvicorn `0.58.0`, Pydantic `2.14.4`, `python-multipart 0.0.37`, HTTPX `0.29.0`, Pytest `9.2.0` |
| **Frontend UI** | Node `v25.4.0`, React `19.3.1`, TypeScript `7.1.2`, Vite `8.4.6`, Tailwind CSS `4.3.5`, Axios `1.23.0`, React Router `7.18.8`, Recharts `3.11.3`, Lucide React `1.96.0` |

---

## Model & Evaluation Results

### PatchCore vs. Baseline CNN Autoencoder (Phase 4)

| Category | Model | Image AUROC | Pixel AUROC | Pixel IoU |
| :--- | :--- | :---: | :---: | :---: |
| **`bottle`** | CNN Autoencoder (`ConvAutoencoder`) | `0.8817` | `0.6165` | `0.0635` |
| **`bottle`** | **PatchCore (Selected)** | **`1.0000`** | **`0.9890`** | **`0.3292`** |
| **`cable`** | CNN Autoencoder (`ConvAutoencoder`) | `0.4567` | `0.4769` | `0.0138` |
| **`cable`** | **PatchCore (Selected)** | **`0.9934`** | **`0.9851`** | **`0.3724`** |

### All 15 MVTec AD Categories (PatchCore Category-Level Means)

| Category Group | Count | Mean Image AUROC | Mean Pixel AUROC | Mean Pixel IoU |
| :--- | :---: | :---: | :---: | :---: |
| **Object Categories** | 10 | `0.9850` | `0.9830` | `0.3028` |
| **Texture Categories** | 5 | `0.9976` | `0.9788` | `0.1300` |

---

## Testing & Performance

Measured on **Apple Silicon M4 (`16 GB` RAM, `mps`)**:

| Check / Benchmark | Verified Result |
| :--- | :--- |
| **Backend Automated Suite** (`pytest -v tests/phase5/`) | **`62 passed, 0 failed, 0 skipped`** (11 test files) |
| **Frontend Production Build** (`npx tsc -b && npm run build`) | **`PASS`** (`2,344` modules, built in `181 ms`) |
| **Cold Startup → `/health`** | `1,472.6 ms` |
| **Cold First `/predict`** (`bottle/train/good/009.png`) | `1,450.5 ms` HTTP (`1,410.4 ms` inference) |
| **Warm `/predict`** (`n = 10`, visuals ON) | **`82.3 ms`** mean HTTP (`62.6 ms` mean `inference_ms`) |
| **Batch Throughput** (`bs = 16`, visuals OFF) | `1,159.8 ms` total (**`13.80 img/s`**, `13.2 KB` payload) |
| **Memory Stability** (10 consecutive runs) | `286.10 MB` MPS allocated, `725.1 MB` peak RSS, `0.00 MB` growth |

---

## Quick Start

### 1. Backend (FastAPI + Uvicorn)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pip install -r requirements-backend.txt

# Start API server with CORS enabled for local Vite frontend
IDC_CORS_ALLOW_ORIGINS="http://localhost:5173,http://127.0.0.1:5173" \
  .venv/bin/uvicorn app.backend.main:app --host 127.0.0.1 --port 8000
```
- **API Base:** `http://127.0.0.1:8000`
- **Interactive Docs (Swagger):** `http://127.0.0.1:8000/docs`

### 2. Frontend (React + Vite)
```bash
cd app/frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```
- **Web App:** `http://127.0.0.1:5173/`

---

## API Reference

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Runtime device, backbone load status, cached memory bank count |
| `GET` | `/categories` | All 15 supported categories, memory-bank & calibration availability |
| `POST` | `/predict` | Single-image inspection with optional base64 PNG heatmaps and masks |
| `POST` | `/predict/batch` | Sequential batch inspection (up to 16 images) with per-item error isolation |

<details>
<summary><strong>Example cURL Requests</strong></summary>

```bash
# Health check
curl http://127.0.0.1:8000/health

# Single-image prediction
curl -X POST http://127.0.0.1:8000/predict \
  -F "category=bottle" \
  -F "calibration_method=global_pooled_p99" \
  -F "post_processing=none" \
  -F "file=@sample.png"

# Batch prediction (lightweight JSON without base64 visuals)
curl -X POST http://127.0.0.1:8000/predict/batch \
  -F "category=bottle" \
  -F "include_heatmaps=false" \
  -F "include_masks=false" \
  -F "files=@img1.png" \
  -F "files=@img2.png"
```

</details>

---

## Project Structure

```text
Industrial-Defect-Classification-/
├── app/
│   ├── backend/                # FastAPI app, model & memory-bank managers, inference, schemas, routes
│   └── frontend/               # React + TypeScript + Vite dashboard, single/batch inspection & history
├── docs/
│   ├── phase5/                 # Backend architecture, validation & benchmark reports
│   ├── phase6/                 # Frontend architecture & step reports
│   ├── phase7/                 # Integration, security, performance & deployment reports
│   └── FINAL_*.md              # Consolidated architecture, model, API, testing & completion docs
├── notebooks/
│   ├── 01_dataset_exploration.ipynb       # Phase 2 EDA (203 cells)
│   ├── 02_image_preprocessing.ipynb       # Phase 3 Preprocessing & Splits (92 cells)
│   └── 03_model_architecture.ipynb        # Phase 4 Autoencoder & 15-category PatchCore (167 cells)
├── tests/phase5/               # 62 automated pytest unit & integration tests
├── .env.example                # Backend environment template
├── requirements.txt            # Core ML dependencies
└── requirements-backend.txt    # Backend API & test dependencies
```

---

## Known Limitations & Readiness

- **Development Complete & Local Demo Ready:** Verified locally on Apple Silicon MPS.
- **Not Publicly Production-Ready:** No authentication or rate limiting, `inference_timeout_sec` is not enforced in-process, `SettingsPage` remains a UI placeholder, no Docker/cloud manifests exist, and interactive headless-Chrome browser QA could not be executed (`DevToolsActivePort` unavailable). Model weights/memory banks (`~523 MB`) and the MVTec AD dataset are gitignored and must be provisioned separately on remote hosts.

---

## Documentation Index

- [Final Project Architecture](docs/FINAL_PROJECT_ARCHITECTURE.md)
- [Final Model Evaluation Summary](docs/FINAL_MODEL_EVALUATION_SUMMARY.md)
- [Final API Documentation](docs/FINAL_API_DOCUMENTATION.md)
- [Final Testing & Deployment Summary](docs/FINAL_TESTING_DEPLOYMENT_SUMMARY.md)
- [Known Limitations & Future Improvements](docs/KNOWN_LIMITATIONS_AND_FUTURE_IMPROVEMENTS.md)
- [Final Project Completion Report](docs/FINAL_PROJECT_COMPLETION_REPORT.md)
