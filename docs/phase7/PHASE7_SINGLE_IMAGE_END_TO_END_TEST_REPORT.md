# Phase 7 – Step 7.3: End-to-End Single Image Inspection Test Report

> **Important Honesty Note:** Real backend HTTP `POST /predict` inference with **real PatchCore on MPS** was **PASS**. However, **actual browser UI interaction** could **NOT** be automated because Chrome remote debugging was unavailable (`DevToolsActivePort` missing). Therefore, the React browser workflow is explicitly marked **NOT VERIFIED**, and exact manual UI test instructions are provided below. Zero source files, notebooks, checkpoints, memory banks, thresholds, or `.env` files were modified.

---

## 1. Executive Summary

| Area | Status | Notes |
| :--- | :---: | :--- |
| Backend startup (`uvicorn` + temporary CORS) | **PASS** | `GET /health` returned `HTTP 200`, `backbone_loaded=False`, `device="mps"`. |
| Frontend dev server (`npm run dev`) | **PASS** | Vite v8.4.6 ready in `227 ms` on `http://localhost:5173/`. |
| Real `POST /predict` — normal validation image | **PASS** | `score=1.671631 < 1.901993` → `is_anomalous=False` (`Normal`). |
| Real `POST /predict` — defective test image | **PASS** | `score=3.620278 > 1.901993` → `is_anomalous=True` (`Anomalous`). |
| Lazy model & memory-bank loading | **PASS** | `/health` moved `backbone_loaded: False → True`, `cached_memory_banks: 0 → 1`. |
| Base64 heatmap & mask PNG decoding | **PASS** | Both decoded cleanly to `(384, 384)` (`RGB` heatmap, `L` binary mask). |
| Safe error checks (`400` / `422`) | **PASS** | Empty upload, unsupported `.txt`, invalid category, and missing file all rejected cleanly. |
| Interactive React browser workflow | **NOT VERIFIED** | Chrome DevTools remote debugging was not enabled (`ENOENT: DevToolsActivePort`). |

---

## 2. Environment & Test Images Used
- **Backend:** `.venv` Python `3.13.9`, PyTorch `2.16.0` (`mps`), FastAPI `0.168.4`, Uvicorn `0.58.0`, temporary process-level `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`.
- **Frontend:** Node `v25.4.0`, Vite `8.4.6`, React `19.3.1` on `http://localhost:5173/inspect/single`.
- **Calibration / Post-processing:** `global_pooled_p99` / `none` (fixed before testing, unchanged based on output).
- **Normal validation image:** `data/raw/mvtec_anomaly_detection/bottle/train/good/009.png` (`900 × 900`, `RGB`, `535,636` bytes, split: `validation` in `train_val_split_manifest.csv`).
- **Defective test image:** `data/raw/mvtec_anomaly_detection/bottle/test/broken_large/000.png` (`900 × 900`, `RGB`, `526,002` bytes, split: official `test/broken_large`).
- No ground-truth masks were uploaded; no thresholds were tuned.

---

## 3. Live HTTP `POST /predict` Results (Real PatchCore on MPS)

### Before Inference (`GET /health`)
```json
{"status": "ok", "app_name": "Industrial Defect Classification API", "app_version": "0.1.0", "device": "mps", "backbone_loaded": false, "cached_memory_banks": 0, "supported_categories_count": 15}
```

### A. Normal Validation Image (`bottle/train/good/009.png` — Cold First Call)
- **HTTP:** `200` | **Total HTTP time:** `1,658.5 ms` | **Model `inference_ms`:** `1,601.0 ms` (includes lazy backbone + `bottle` bank load)
- **Scores:** `anomaly_score = 1.671631` (finite) | `image_threshold = 1.901993` | `pixel_threshold = 1.499578`
- **Decision:** **`is_anomalous = false`** (`Normal`) | `calibration_status = "calibrated"`
- **Pixel summary:** `anomalous_pixel_pct = 0.4768%` | `connected_components = 7` | `device = "mps"`
- **Visual payloads decoded:**
  - `heatmap`: `image/png`, declared `(384, 384)`, actual `(384, 384)`, mode `RGB`, `86,860` b64 chars
  - `binary_mask`: `image/png`, declared `(384, 384)`, actual `(384, 384)`, mode `L`, `844` b64 chars

### After First Inference (`GET /health`)
```json
{"status": "ok", "app_name": "Industrial Defect Classification API", "app_version": "0.1.0", "device": "mps", "backbone_loaded": true, "cached_memory_banks": 1, "supported_categories_count": 15}
```

### B. Defective Test Image (`bottle/test/broken_large/000.png` — Warm Call)
- **HTTP:** `200` | **Total HTTP time:** `82.5 ms` | **Model `inference_ms`:** `62.4 ms`
- **Scores:** `anomaly_score = 3.620278` (finite) | `image_threshold = 1.901993` | `pixel_threshold = 1.499578`
- **Decision:** **`is_anomalous = true`** (`Anomalous`) | `calibration_status = "calibrated"`
- **Pixel summary:** `anomalous_pixel_pct = 34.6185%` | `connected_components = 3` | `device = "mps"`
- **Visual payloads decoded:**
  - `heatmap`: `image/png`, declared `(384, 384)`, actual `(384, 384)`, mode `RGB`, `61,232` b64 chars
  - `binary_mask`: `image/png`, declared `(384, 384)`, actual `(384, 384)`, mode `L`, `2,768` b64 chars

---

## 4. Safe Error Handling Checks

| Test Case | HTTP | Response | Status |
| :--- | :---: | :--- | :---: |
| Empty upload (`b""`) | `400` | `INVALID_IMAGE` (`req_95bf7b5322a1`) | **PASS** |
| Unsupported extension (`.txt`) | `400` | `INVALID_IMAGE` (`req_2ca739d2a64f`) | **PASS** |
| Invalid category (`invalid_cat`) | `400` | `INFERENCE_ERROR` (`req_04405e2810bd`) | **PASS** |
| Missing file | `422` | FastAPI default validation `detail` list | **PASS** |

---

## 5. Manual Browser UI Test Instructions (Required to Complete UI Check)
Because Chrome remote debugging was unavailable (`DevToolsActivePort` missing), run these steps manually:
1. Terminal 1: `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173 .venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000`
2. Terminal 2: `cd app/frontend && npm run dev`
3. Open `http://localhost:5173/inspect/single` with DevTools Console open.
4. Confirm 15 categories load in the dropdown; select `bottle`, `Global Pooled (P99)`, `None`, keep Heatmaps & Masks checked.
5. Upload `data/raw/mvtec_anomaly_detection/bottle/train/good/009.png` → verify preview → click **Run Inspection** → expect **Normal**, score `~1.67`, threshold `~1.90` → click **Heatmap** and **Binary Mask** tabs.
6. Upload `data/raw/mvtec_anomaly_detection/bottle/test/broken_large/000.png` → confirm previous results clear immediately → click **Run Inspection** → expect **Anomalous**, score `~3.62` → verify **Heatmap** and **Binary Mask** tabs.
7. Click **New Inspection** → confirm form and results reset cleanly.

---

## 6. Issues Discovered & Preservation
- **No backend or PatchCore defects discovered.**
- **Browser automation blocker:** Chrome remote debugging was not active (`ENOENT: /Users/lakshsorathiya/Library/Application Support/Google/Chrome/DevToolsActivePort`).
- **Pre-existing minor UI note from Step 7.1:** `AnomalyVisualization.tsx` creates an object URL without revoking it on unmount.
- **Preservation:** Zero Phase 1–6 source files, notebooks, checkpoints, memory banks, thresholds, or `.env` files modified. Both test daemon servers were cleanly stopped after testing. Nothing committed or pushed to GitHub.
- **Step 7.3 Status:** **PARTIAL** (Backend/PatchCore HTTP workflow **PASS**; interactive browser UI workflow **NOT VERIFIED** pending manual test or Chrome remote debugging).
