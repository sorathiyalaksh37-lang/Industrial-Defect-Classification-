# Phase 7 – Step 7.7: Deployment Preparation Report

> **Scope:** Controlled local production deployment test and readiness audit. Zero source files, notebooks, checkpoints, memory banks, thresholds, package manifests, or `.env` files were modified. No public/cloud deployment was created, and nothing was committed or pushed to GitHub.

---

## 1. Deployment Readiness Summary
- **Local Production Deployment Test:** **PASS** (both FastAPI `uvicorn --workers 1` with `IDC_DEBUG=false` and Vite production build + `vite preview` static server ran cleanly).
- **Interactive Browser Verification:** **NOT VERIFIED** (Chrome remote debugging unavailable).
- **Public / Cloud Production Deployment:** **NOT READY** (no authentication, no rate limiting, no enforced in-process timeouts, no multi-worker load test, and no Docker/CI/TLS setup).

---

## 2. Backend Deployment Audit
- **Startup & Shutdown:** FastAPI `lifespan` initializes lazily (`backbone_loaded=False`) and closes model hooks cleanly on shutdown (**Tested: PASS**).
- **Uvicorn Config:** Runs cleanly with `--workers 1 --host 127.0.0.1 --port 8000` (**Tested: PASS**). Multi-worker (`--workers > 1`) is **not** recommended on Apple Silicon MPS (would duplicate `~286 MB+` MPS allocations per worker) and remains **Not Verified**.
- **Environment Handling:** All settings override via `IDC_*` env vars (`.env.example` documented; no secrets in repo).
- **CORS:** Disabled by default; enabled via `IDC_CORS_ALLOW_ORIGINS` with wildcard `*` rejected (**Tested: PASS**).
- **Dependencies:** Pinned in `requirements.txt` + `requirements-backend.txt`.
- **Health & Logging:** `GET /health` and `GET /categories` work without forcing model load.

---

## 3. Frontend Deployment Audit
- **Production Build (`npm run build`):** `tsc -b && vite build` succeeded in `192ms`, producing `dist/` (`448 KB` total; JS `398,109` bytes, CSS `29,368` bytes) (**Tested: PASS**).
- **API Base URL:** Compiled bundle embeds `http://127.0.0.1:8000` (overridable at build time via `VITE_API_BASE_URL`) and contains **no** `localhost:5173` dev URLs (**Tested: PASS**).
- **React Router (`BrowserRouter`):** `GET /inspect/single` returned `HTTP 200` on `vite preview`, which handles SPA fallback automatically. *Note:* When deploying to Nginx/S3/Netlify/Vercel, an explicit SPA fallback rewrite (`/* -> /index.html`) must be configured (**Prepared, requires deployment target**).

---

## 4. Environment Variable Configuration (Production-Style Local)
- **Backend (temporary process-level):** `IDC_DEBUG=false`, `IDC_CORS_ALLOW_ORIGINS=http://127.0.0.1:4173`
- **Frontend (build-time):** `VITE_API_BASE_URL=http://127.0.0.1:8000` (default)

---

## 5. Local Production Deployment Commands

```bash
# Terminal 1 — Backend (production-style single worker)
IDC_DEBUG=false IDC_CORS_ALLOW_ORIGINS=http://127.0.0.1:4173 \
  .venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000 --workers 1

# Terminal 2 — Frontend (build + static preview)
cd app/frontend && npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

---

## 6. Backend Health & Prediction Test Results (Production-Style)
- `GET /health`: **`HTTP 200`**, `status="ok"`, `device="mps"`, `backbone_loaded=False`, `cached_memory_banks=0`, `supported_categories_count=15` (**PASS**).
- `GET /categories`: **`HTTP 200`**, `15` categories (**PASS**).
- `OPTIONS /predict` (`Origin: http://127.0.0.1:4173`): **`HTTP 200`**, `ACAO: http://127.0.0.1:4173` (**PASS**).
- `POST /predict` (`bottle/train/good/009.png`, `global_pooled_p99`, `none`): **`HTTP 200`**, `score=1.671631`, `thr=1.901993`, `is_anomalous=False`, `device="mps"`, `ms=1,399.7` (**PASS**).

---

## 7. Frontend Production Build & Static Serving Results
- `GET http://127.0.0.1:4173/`: **`HTTP 200`** (`458` bytes, `<div id="root">` present) (**PASS**).
- `GET /assets/index-CaJ2793m.js`: **`HTTP 200`** (`398,109` bytes) (**PASS**).
- `GET /assets/index-BU8mWANg.css`: **`HTTP 200`** (`29,368` bytes) (**PASS**).
- `GET /favicon.svg`: **`HTTP 200`** (`9,522` bytes) (**PASS**).
- `GET /inspect/single`: **`HTTP 200`** (SPA fallback) (**PASS**).
- Interactive browser rendering & live UI clicks: **NOT VERIFIED** (Chrome remote debugging unavailable).

---

## 8. Docker Assessment
- Checked repository root: **no `Dockerfile`, `docker-compose.yml`, `.dockerignore`, or cloud manifests (`Procfile`, `render.yaml`, `fly.toml`, `railway.json`) exist** (**Verified**).
- Not added in Step 7.7 because no target platform was selected and unnecessary infrastructure changes were prohibited.

---

## 9. Cloud Deployment Options (Comparison — Requires User Target Selection)

| Option | Fit | Requirements & Limitations |
| :--- | :--- | :--- |
| **Static Frontend (Vercel/Netlify/S3+CDN) + GPU/CPU Backend VM (EC2/GCP/Azure)** | **Best fit** | Needs Docker/systemd for FastAPI, `391.51 MB` memory banks + `131.82 MB` weights baked/mounted, SPA rewrite rule, and HTTPS + auth proxy. |
| **Single Container / PaaS (Render/Fly/Cloud Run)** | Moderate | Must bundle `~523 MB` model/bank artifacts or mount volume; cold starts & RAM (`>= 2–4 GB`) needed; CPU-only unless GPU tier selected. |
| **Local On-Premise Workstation (Mac/Linux)** | **Ready now (single-user)** | Works immediately via Uvicorn + static server for internal offline inspection. |

---

## 10. Security Limitations & Unresolved Risks (Explicitly Documented)
1. **No authentication or rate limiting** (**NOT IMPLEMENTED**).
2. **In-process `inference_timeout_sec` not enforced** (**NOT IMPLEMENTED** — requires worker-level supervision).
3. **High-concurrency & multi-worker behavior** (**NOT VERIFIED**).
4. **Interactive browser single-image & batch workflows** (**NOT VERIFIED**).
5. **FastAPI `422` & malformed multipart errors** do not use `ErrorResponse` (**PARTIAL**).

---

## 11. Deployment Blockers (for Public Deployment)
- Must add authentication/TLS reverse proxy and rate limiting.
- Must configure explicit production `IDC_CORS_ALLOW_ORIGINS` and `VITE_API_BASE_URL`.
- Must provision model/memory-bank artifacts (`~523 MB` total, currently gitignored) on the target host.
- Must complete manual browser UI verification.

---

## 12. Final Deployment Readiness Decision
- **Local single-user / internal demo deployment:** **READY (Verified)**.
- **Public internet / multi-user production deployment:** **NOT READY** until security controls, worker supervision, artifact packaging, and browser verification are completed.

---

## 13. Files Created or Modified
- **Created:** `docs/phase7/PHASE7_DEPLOYMENT_PREPARATION_REPORT.md`
- **Regenerated (gitignored):** `app/frontend/dist/`
- **Modified source files:** None.

---

## 14. Git Preservation Audit
- `git status` confirms only `docs/phase7/PHASE7_DEPLOYMENT_PREPARATION_REPORT.md` is untracked; zero Phase 1–6 source files, notebooks, checkpoints, memory banks, thresholds, or `.env` files modified. Nothing committed or pushed to GitHub. Temporary servers stopped cleanly.
