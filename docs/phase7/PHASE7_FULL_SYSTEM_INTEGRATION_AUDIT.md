# Phase 7 – Step 7.1: Full-System Integration Audit

> **Audit Scope:** Strictly **audit-only**. No application code, notebooks, checkpoints, memory banks, thresholds, datasets, packages, or environment files were modified. No live end-to-end predictions were executed and nothing was committed or pushed to GitHub.

---

## 1. Executive Summary
- **Backend ↔ Frontend API contract alignment is strong:** All 4 FastAPI endpoints (`GET /health`, `GET /categories`, `POST /predict`, `POST /predict/batch`), request `FormData` fields, and TypeScript interfaces in `app/frontend/src/types/api.ts` match the Pydantic v2 models in `app/backend/schemas.py` with **no `/api/v1` prefix mismatch**.
- **2 major blockers prevent immediate live integration out-of-the-box:**
  1. **CORS is disabled by default** (no root `.env` setting `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`, and `vite.config.ts` has no dev proxy).
  2. **`app/frontend/node_modules/` is not installed locally** (so `tsc -b && vite build` cannot run yet without installing npm dependencies).
- **1 minor UI resource leak** (`URL.createObjectURL` without `revokeObjectURL` cleanup in `AnomalyVisualization.tsx`) and **2 placeholder pages** (`HistoryPage.tsx`, `SettingsPage.tsx`) were identified.

---

## 2. Project Architecture Overview
- **ML Core (Phase 4):** Frozen `wide_resnet50_2` (`IMAGENET1K_V1`), `layer2` + `layer3` (`1536`-dim, `48 × 48` grid), 15 category-specific PatchCore memory banks (`391.51 MB` total), validation-only calibration (`global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`), optional `cc_min64` post-processing.
- **Backend (Phase 5):** FastAPI (`0.168.4`) + Uvicorn (`0.58.0`) + Pydantic (`2.14.4`) + PyTorch (`2.16.0`, `mps`) on `http://127.0.0.1:8000`.
- **Frontend (Phase 6):** React (`19.3.1`) + TypeScript (`~7.1.2`) + Vite (`8.4.5`) + Axios (`1.23.0`) + React Router (`7.18.8`) on `http://localhost:5173`.

---

## 3. Actual Repository Structure
- `app/backend/` — `config.py`, `model_manager.py`, `memory_bank_manager.py`, `preprocessing.py`, `inference.py`, `schemas.py`, `serializer.py`, `main.py`, `routes/{health,categories,predictions}.py`
- `app/frontend/` — `package.json`, `vite.config.ts`, `.env.example`, `src/api/{client,health,categories,predictions,index,verify}.ts`, `src/types/api.ts`, `src/config/constants.ts`, `src/utils/apiError.ts`, `src/hooks/{useBackendHealth,useCategories}.ts`, `src/pages/{DashboardPage,SingleInspectionPage,BatchInspectionPage,HistoryPage,SettingsPage,NotFoundPage}.tsx`, `src/components/{layout,common,dashboard,inspection,batch}/`
- `tests/phase5/` — 11 pytest modules (`62` passing tests reported in Step 5.14)
- `notebooks/` — `01_dataset_exploration.ipynb`, `02_image_preprocessing.ipynb`, `03_model_architecture.ipynb`
- `docs/phase5/`, `docs/phase6/`, `docs/phase7/`

---

## 4. Backend Endpoint Audit (Verified via `app.openapi()["paths"]`)

| Method | Path | Request Format | Response Schema | Registered? |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/health` | None | `HealthResponse` | **Yes** |
| `GET` | `/categories` | None | `CategoriesResponse` | **Yes** |
| `POST` | `/predict` | `multipart/form-data` (`category`, `file`, optional `calibration_method`, `post_processing`, `include_heatmaps`, `include_masks`) | `PredictionResponse` | **Yes** |
| `POST` | `/predict/batch` | `multipart/form-data` (`category`, `files[]`, optional `calibration_method`, `post_processing`, `include_heatmaps`, `include_masks`) | `BatchPredictionResponse` | **Yes** |

- **No `/api/v1` prefix** is used by the backend.
- **Note on FastAPI `0.168.4`:** `app.routes` wraps included routers in `_IncludedRouter` objects, but `app.openapi()["paths"]` confirms all 4 endpoints above are registered cleanly.

---

## 5. Frontend API Integration Audit (Verified via Source Code)
- **Base URL:** `http://127.0.0.1:8000` (from `VITE_API_BASE_URL` or fallback in `src/config/constants.ts`). Matches backend default port `8000`.
- **Paths used:** `/health`, `/categories`, `/predict`, `/predict/batch` — **exact match** (no `/api/v1` assumption).
- **Multipart uploads:** `predictImage()` sends `category`, `file`, and optional params via `FormData`; `predictBatch()` appends each file under field name `files`. Axios handles boundary automatically.
- **Error handling:** `src/utils/apiError.ts` maps `ErrorResponse` (`error_code`, `message`, `request_id`), network errors, timeouts (`ECONNABORTED`), and `503`/`400` responses cleanly.
- **Request ID:** `client.ts` injects `X-Request-ID`, which backend `_error_response()` echoes back.
- **Routing (`App.tsx`):** `/`, `/inspect/single`, `/inspect/batch`, `/history` (placeholder), `/settings` (placeholder), `*` (`NotFoundPage`).

---

## 6. Request & Response Compatibility Analysis
- `HealthResponse`, `CategoryItem`, `CategoriesResponse`, `HeatmapPayload`, `MaskPayload`, `ModelInfoPublic`, `PredictionResponse`, `BatchPredictionItem`, `BatchPredictionResponse`, and `ErrorResponse` in `app/frontend/src/types/api.ts` match `app/backend/schemas.py` **field-for-field and type-for-type**.
- **Null/uncalibrated handling:** `is_anomalous: boolean | null`, `image_threshold: number | null`, `pixel_threshold: number | null` are properly typed and handled as `'Uncalibrated'` in `BatchInspectionPage.tsx` CSV export and `PredictionResponse` docs.
- **Minor nuance:** FastAPI `422` `RequestValidationError` uses FastAPI's default JSON body (not `ErrorResponse`), which `apiError.ts` falls back to handling as `HTTP 422: ...`.

---

## 7. Model & Inference Integration Audit (Verified via Source & Existing Reports)
- **Backbone:** Frozen `wide_resnet50_2` (`Wide_ResNet50_2_Weights.IMAGENET1K_V1`), `layer2` + `layer3` (`1536`-dim).
- **Preprocessing:** RGB, bilinear `384 × 384`, ImageNet normalization (`mean=[0.485,0.456,0.406]`, `std=[0.229,0.224,0.225]`).
- **Memory banks:** All 15 categories verified in Phase 5 Step 5.1/5.5 (`391.51 MB`, 4 `.pt` + 11 `.npy`).
- **Calibration methods:** `global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad` match identically between `app/backend/config.py`, `app/frontend/src/types/api.ts`, and `InspectionConfig.tsx`.
- **Post-processing methods:** `none`, `cc_min64` match identically between backend and frontend.

---

## 8. Dataset Category Verification
All 15 MVTec AD categories match identically across backend `SUPPORTED_CATEGORIES` and frontend dynamic `/categories` consumption:
- **Objects (10):** `bottle`, `cable`, `capsule`, `hazelnut`, `metal_nut`, `pill`, `screw`, `toothbrush`, `transistor`, `zipper`
- **Textures (5):** `carpet`, `grid`, `leather`, `tile`, `wood`

---

## 9. Environment & Configuration Audit
- **Backend (`.venv`):** Python `3.13.9`, device resolves to **`mps`** (`CUDA=False`), `max_upload_size_mb=10.0`, `max_batch_size=16`, `allowed_image_extensions=('.png', '.jpg', '.jpeg', '.bmp', '.tif', '.tiff')`.
- **Backend `.env`:** **NOT present** → `cors_allow_origins=()` (**CORS disabled**).
- **Frontend:** Node `v25.4.0`, npm `11.7.0`. `app/frontend/.env.example` exists (`VITE_API_BASE_URL=http://127.0.0.1:8000`, `VITE_API_TIMEOUT_MS=30000`, `VITE_MAX_UPLOAD_SIZE_MB=10`, `VITE_MAX_BATCH_SIZE=16`). `app/frontend/.env.development` is **NOT present** (falls back to defaults in `constants.ts`).
- **Frontend `node_modules/`:** **NOT installed** locally (not installed in Step 7.1 due to audit-only restriction).
- **Vite dev proxy:** **NOT configured** in `app/frontend/vite.config.ts`.
- **No secrets exposed.**

---

## 10. Integration Compatibility Matrix

| Component | Backend Implementation | Frontend Implementation | Compatibility | Findings |
| :--- | :--- | :--- | :---: | :--- |
| Health check | `GET /health` (`HealthResponse`) | `getHealth()` + `useBackendHealth` (30s poll) | **PASS** | Exact path & schema match (source verified). |
| Category listing | `GET /categories` (`CategoriesResponse`) | `getCategories()` + `useCategories` | **PASS** | Exact path & schema match; 15 categories verified. |
| Single image prediction | `POST /predict` (`PredictionResponse`) | `predictImage()` + `SingleInspectionPage` | **PASS** | `FormData` fields & response types match exactly. |
| Batch prediction | `POST /predict/batch` (`BatchPredictionResponse`) | `predictBatch()` + `BatchInspectionPage` | **PASS** | `files` field, order, & per-item error schema match. |
| Calibration methods | `global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad` | `InspectionConfig.tsx` + `types/api.ts` | **PASS** | Exact literal string match across stack. |
| Post-processing | `none`, `cc_min64` | `InspectionConfig.tsx` + `types/api.ts` | **PASS** | Exact literal string match across stack. |
| Heatmap output | `HeatmapPayload` (base64 PNG, Jet, `score_min`/`score_max`) | `AnomalyVisualization.tsx` (`data:` URI) | **PARTIAL** | Format matches, but `createObjectURL` lacks `revokeObjectURL` cleanup. |
| Mask output | `MaskPayload` (base64 grayscale PNG) | `AnomalyVisualization.tsx` (`data:` URI) | **PASS** | Format & rendering match cleanly. |
| Error handling | Centralized `ErrorResponse` (`400`/`503`/`500`) + default `422` | `apiError.ts` handles `ErrorResponse` + HTTP fallback | **PASS** | Minor gap: FastAPI `422` is not wrapped in `ErrorResponse`. |
| Environment configuration | `.env.example` present; `.env` absent | `.env.example` present; `.env.development` & `node_modules/` absent | **PARTIAL** | Defaults align, but frontend deps not installed locally. |
| CORS | Disabled when `IDC_CORS_ALLOW_ORIGINS` is empty | Direct fetch to `http://127.0.0.1:8000` (no Vite proxy) | **FAIL** | Browser requests from `http://localhost:5173` will be blocked until `.env` or Vite proxy is configured. |
| Frontend TypeScript build | N/A | `tsc -b && vite build` | **NOT VERIFIED** | `node_modules/` missing locally; install prohibited in audit-only step. |
| History & Settings pages | No backend endpoints | Placeholder pages (`HistoryPage`, `SettingsPage`) | **NOT IMPLEMENTED** | Explicitly marked "Coming Soon". |

**Status Counts (13 rows):** `PASS`: **8** | `FAIL`: **1** | `PARTIAL`: **2** | `NOT IMPLEMENTED`: **1** | `NOT VERIFIED`: **1**

---

## 11. Existing Test & Build Verification Results
- **Backend OpenAPI route inspection (command executed):** Verified all 4 endpoints (`GET /categories`, `GET /health`, `POST /predict`, `POST /predict/batch`).
- **Backend settings check (command executed):** Verified `device=mps`, `cors_allow_origins=()`, `max_upload_size_mb=10.0`, `max_batch_size=16`, `15` categories.
- **Backend pytest suite (reported in Phase 5 Step 5.14):** `62 passed, 0 failed, 0 skipped` (not re-run in Step 7.1).
- **Frontend `tsc -b && vite build`:** **NOT VERIFIED** (`node_modules/` absent locally).
- **Live end-to-end browser predictions:** **NOT RUN** (deferred to later Phase 7 steps).

---

## 12. Critical Issues
- **None** in the Python/TypeScript contract itself (no schema mismatches or broken endpoint paths).

## 13. Major Issues
1. **CORS blocks local dev browser requests (`FAIL`)**
   - **Files:** `app/backend/main.py` (`create_app`), `app/backend/config.py` (`cors_allow_origins`), `app/frontend/vite.config.ts`
   - **What is wrong:** No root `.env` sets `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`, and `vite.config.ts` has no proxy.
   - **Why it matters:** Every browser API call from Vite (`:5173`) to FastAPI (`:8000`) will fail CORS checks.
   - **Recommended fix (Step 7.2):** Create local `.env` with `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173` (and/or add a Vite dev proxy).
2. **Frontend dependencies not installed locally (`NOT VERIFIED`)**
   - **Path:** `app/frontend/node_modules/`
   - **What is missing:** `npm install` has not been run on this machine after pulling Phase 6.
   - **Why it matters:** Frontend dev server, TypeScript check, and production build cannot execute.
   - **Recommended fix (Step 7.2):** Run `npm install` in `app/frontend/` and verify `npm run build`.

## 14. Minor Issues
1. **Object URL leak in `AnomalyVisualization.tsx`**
   - **File:** `app/frontend/src/components/inspection/AnomalyVisualization.tsx` (`useState(() => URL.createObjectURL(originalImage))`)
   - **What is wrong:** `URL.revokeObjectURL(originalImageUrl)` is never called on unmount or file change.
   - **Why it matters:** Repeated inspections retain decoded image blobs in browser memory.
   - **Recommended fix:** Add a `useEffect` cleanup calling `URL.revokeObjectURL(url)`.
2. **FastAPI `422` validation errors bypass `ErrorResponse`**
   - **File:** `app/backend/main.py`
   - **Recommended fix:** Optional `RequestValidationError` handler (if unified error JSON is desired across all `4xx` responses).
3. **Stale docstring in `app/backend/main.py`**
   - **File:** `app/backend/main.py` lines 3–5 still state it does not implement `/predict` or `/predict/batch`.

## 15. Missing or Unverified Functionality
- `HistoryPage.tsx` and `SettingsPage.tsx` are UI placeholders (no persistence/backend endpoints).
- `inference_timeout_sec` is validated in config but not actively enforced in-process.
- Live browser ↔ FastAPI end-to-end predictions have not yet been executed in Phase 7.

## 16. Recommended Fixes (Prioritized)
1. **[P1 — Major]** Configure local `.env` with `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173` (or Vite proxy).
2. **[P1 — Major]** Run `npm install` and `npm run build` in `app/frontend/`.
3. **[P2 — Minor]** Add `URL.revokeObjectURL` cleanup in `AnomalyVisualization.tsx`.
4. **[P3 — Cleanup]** Update stale docstring in `app/backend/main.py`.

## 17. Phase 7 Step 7.1 Completion Status
- **Status:** **COMPLETE** (audit-only).
- **Preservation confirmed:** Zero existing Phase 1–6 code, notebooks, checkpoints, memory banks, thresholds, or configs modified.
