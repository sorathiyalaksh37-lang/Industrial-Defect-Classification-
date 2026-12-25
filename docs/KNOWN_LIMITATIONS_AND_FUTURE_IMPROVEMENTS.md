# Known Limitations and Future Improvements

**Project:** Industrial Defect Classification – Deep Learning (MVTec AD + PatchCore + FastAPI + React/TypeScript/Vite)

This document separates **verified current limitations** observed during Phases 1–7 from **optional future improvements**.

---

## 1. Verified Current Limitations

### 1.1 Interactive Browser UI Verification (`NOT VERIFIED`)
- Live interactive testing of the React UI in Chrome (file drag-and-drop, `/inspect/single`, `/inspect/batch`, heatmap/overlay rendering, and error banners) was **not executed** in Steps 7.3–7.7 because Chrome remote debugging (`DevToolsActivePort`) was unavailable in the environment.
- All frontend/backend integration confidence currently rests on static TypeScript/API contract audits, successful Vite production builds (`448 KB`), static `vite preview` HTTP `200` checks, and direct HTTP API tests against FastAPI.

### 1.2 Public Production Deployment Readiness (`NO`)
- **No Authentication or Authorization:** All endpoints (`/health`, `/categories`, `/predict`, `/predict/batch`) are unauthenticated.
- **No Rate Limiting:** No request throttling or per-IP quota enforcement is configured.
- **Unenforced Inference Timeout:** `inference_timeout_sec` exists in backend settings but is not enforced in-process during PatchCore inference.
- **Single-Worker / Local Concurrency Scope:** Performance and memory (`286.10 MB` MPS allocated, `725.1 MB` peak RSS) were measured in a single-process local configuration on Apple Silicon MPS. Multi-worker Uvicorn scaling and concurrent GPU/MPS contention remain untested.
- **No Containerization or Cloud Manifests:** No `Dockerfile`, `docker-compose.yml`, Kubernetes manifests, or reverse-proxy configurations exist in the repository.
- **External Model Artifact Provisioning:** The `~523 MB` of model artifacts (including `391.51 MB` across 15 PatchCore memory banks) and dataset files are gitignored and must be provisioned separately on any deployment host.

### 1.3 Backend Error Envelope & Frontend UX Gaps
- **Inconsistent `422` / Malformed Multipart Wrapper:** FastAPI request validation errors (`422`) and malformed multipart payloads return FastAPI's default `{"detail": ...}` payload rather than the standardized `ErrorResponse` schema used by `400`/`500`/`503` handlers.
- **Client-Side Validation Error Visibility:** Static inspection in Step 7.5 noted that `ImageUpload.tsx` and `BatchImageUpload.tsx` silently discard client-side `validationError` state instead of displaying it prominently to the user.

### 1.4 Placeholder Frontend Pages
- `app/frontend/src/pages/HistoryPage.tsx` renders a placeholder (`"Inspection History Coming Soon"`).
- `app/frontend/src/pages/SettingsPage.tsx` renders a placeholder (`"Settings Interface Coming Soon"`).

### 1.5 Calibration & Texture Category Sensitivity
- Normal-only pixel threshold calibration (`global_pooled_p99`) controls the overall pixel activation rate across validation pixels, but texture categories (such as `carpet`, `grid`, and `wood`) exhibit higher per-image false-positive pixel activation variance on individual normal images.

---

## 2. Optional Future Improvements

1. **Interactive Browser E2E Suite:** Add Playwright or Cypress tests to verify `/inspect/single`, `/inspect/batch`, client-side validation messages, and heatmap canvas rendering in a real browser.
2. **Production Hardening:**
   - Add API key / OAuth authentication and rate limiting (e.g., behind Nginx/Caddy or FastAPI middleware).
   - Enforce `inference_timeout_sec` via async/worker cancellation or request timeout middleware.
   - Normalize `RequestValidationError` (`422`) to return the same `ErrorResponse` JSON structure as other error handlers.
3. **Containerization & Artifact Delivery:** Add a multi-stage `Dockerfile` (serving built `dist/` or behind a reverse proxy) and an artifact fetch/verification script for the 15 memory banks and cached `WideResNet50_2` weights.
4. **UI Feature Completion:** Implement persistent inspection history (`HistoryPage.tsx`) and runtime calibration/post-processing preferences (`SettingsPage.tsx`), and surface `validationError` in `ImageUpload.tsx` and `BatchImageUpload.tsx`.
5. **Localization & Calibration Refinement:** Evaluate validation-driven post-processing (e.g., Gaussian smoothing / connected-component filtering) and per-image quantile calibration on independent defect localization benchmarks.
