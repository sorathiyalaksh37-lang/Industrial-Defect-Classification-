# Phase 7 – Step 7.2: Environment and Runtime Verification

> **Scope:** Environment setup and runtime verification only. No application source code, notebooks, checkpoints, memory banks, thresholds, `package.json`, `package-lock.json`, or permanent `.env` files were modified. No model predictions (`/predict` or `/predict/batch`) were run, and nothing was committed or pushed to GitHub.

---

## 1. Executive Summary
- **All Step 7.2 checks PASSED.**
- Locked frontend dependencies installed cleanly via `npm ci` (`0` vulnerabilities).
- TypeScript compilation (`tsc -b`) and Vite production build (`npm run build`) succeeded in `200ms`.
- Backend (`uvicorn app.backend.main:app`) started cleanly with MPS detected, `GET /health` and `GET /categories` (15 categories) returned `HTTP 200`.
- Real HTTP `OPTIONS` CORS preflight accepted `http://localhost:5173` (`HTTP 200`) and rejected `https://unapproved.example.org` (`HTTP 400`, no `Access-Control-Allow-Origin`).
- Vite dev server started and served `http://localhost:5173/` (`HTTP 200`, `text/html`).

---

## 2. Verification Matrix

| Test | Command Executed | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :---: |
| Frontend `npm ci` | `cd app/frontend && npm ci` | Clean install from lockfile | `added 114 packages, audited 121 packages in 2s`, `0 vulnerabilities` | **PASS** |
| TypeScript compile | `cd app/frontend && npx tsc -b` | Exit `0`, no errors | Exit `0` | **PASS** |
| Vite prod build | `cd app/frontend && npm run build` | Exit `0`, `dist/` built | `2343 modules transformed`, `dist/assets/index-CaJ2793m.js` (`398.10 kB`, gzip `121.66 kB`), `200ms` | **PASS** |
| Backend `GET /health` | `uvicorn app.backend.main:app` + `httpx GET /health` | `HTTP 200`, `backbone_loaded=False` | `HTTP 200`, `status="ok"`, `device="mps"`, `backbone_loaded=False`, `cached_memory_banks=0`, `supported_categories_count=15` | **PASS** |
| Backend `GET /categories` | `httpx GET /categories` | `HTTP 200`, `15` categories | `HTTP 200`, `15` categories, `3` calibration methods, `2` post-processing methods | **PASS** |
| CORS preflight (allowed) | `OPTIONS /predict` (`Origin: http://localhost:5173`, temporary env) | `HTTP 200`, ACAO echoed | `HTTP 200`, `ACAO: http://localhost:5173`, `ACAM: GET, POST, OPTIONS`, `ACAH: X-Request-ID`, `ACAC: true` | **PASS** |
| CORS preflight (unapproved) | `OPTIONS /predict` (`Origin: https://unapproved.example.org`) | No ACAO granted | `HTTP 400`, `ACAO: None` | **PASS** |
| Vite dev server | `npm run dev` + `GET http://localhost:5173/` | `HTTP 200`, HTML shell | `HTTP 200`, `text/html`, `615` bytes, `<div id="root">` present | **PASS** |

---

## 3. Environment Details

### Backend (`.venv`, Python `3.13.9`, `MPS = True`, `CUDA = False`)
- `fastapi`: `0.168.4` | `uvicorn`: `0.58.0` | `pydantic`: `2.14.4` | `python-multipart`: `0.0.37`
- `torch`: `2.16.0` | `torchvision`: `0.29.2` | `numpy`: `2.5.5` | `scipy`: `1.18.1`
- `opencv-python`: `5.1.0` | `pillow`: `13.0.0` | `httpx`: `0.29.0` | `pytest`: `9.2.0`

### Frontend (`Node v25.4.0`, `npm 11.7.0`, installed via `npm ci`)
- `react`: `19.3.1` | `react-dom`: `19.3.1` | `vite`: `8.4.6` | `typescript`: `7.1.2`
- `tailwindcss`: `4.3.5` | `axios`: `1.23.0` | `react-router-dom`: `7.18.8` | `recharts`: `3.11.3` | `lucide-react`: `1.96.0`

---

## 4. Environment Variable Verification
- Backend CORS was supplied **only as a temporary process-level variable** (`IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`). No permanent `.env` file was created.
- Frontend default `VITE_API_BASE_URL` resolves to `http://127.0.0.1:8000` (no missing env var prevents Vite startup).
- No secrets or credentials exposed.

---

## 5. Issues Encountered & Recommended Next Actions
- **No blocking runtime errors.**
- Notice: `vite` installed by `npm ci` is `8.4.6` (matching `package-lock.json`, compatible with `^8.4.5` in `package.json`).
- **Next action (Step 7.3):** Run controlled live end-to-end integration tests across both frontend and backend (starting with synthetic images and temporary process-level CORS, before any UI/bug fixes).

---

## 6. Preservation Audit
- `git status`: only `docs/phase7/` is untracked.
- Zero Phase 1–6 source files, notebooks, model artifacts, `package.json`, `package-lock.json`, or permanent `.env` files modified.
- Only generated `app/frontend/node_modules/` and `app/frontend/dist/` (both gitignored) were created.
- **Step 7.2 Status:** **COMPLETE**.
