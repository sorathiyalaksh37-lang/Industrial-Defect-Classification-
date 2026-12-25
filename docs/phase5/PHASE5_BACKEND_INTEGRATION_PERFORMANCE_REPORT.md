# Phase 5 – Step 5.13: Backend Integration and Performance Report

## 1. Environment
- **Python:** `3.13.9` (`.venv`)
- **PyTorch / torchvision:** `2.16.0` / `0.29.2`
- **Device:** Apple Silicon **`mps`** (`CUDA = False`; CPU fallback tested via config)
- **Server / Client:** Real `uvicorn` subprocess + `httpx.Client` (synthetic `384 × 384` RGB PNGs)

## 2. Stage-Level Breakdown (In-Process, Warm, `bottle`, `mps`, `n = 5`)

| Stage | Mean (ms) | Median (ms) | Share |
| :--- | ---: | ---: | ---: |
| Image preprocessing | `2.18` | `2.03` | ~3% |
| Feature extraction (`wide_resnet50_2` `layer2`+`layer3`) | **`39.12`** | **`39.09`** | **~56%** |
| Nearest-neighbor `cdist` + bilinear upsample | **`20.49`** | **`20.42`** | **~30%** |
| Gaussian smoothing (`sigma=4.0`) | `1.59` | `1.49` | ~2% |
| Base64 PNG heatmap + mask serialization | `6.17` | `3.38` | ~9% |

- **Peak process RSS (`resource.getrusage`):** **`782.5 MB`** (macOS `ru_maxrss`).

## 3. Live Uvicorn + HTTPX End-to-End Measurements

- **Cold server startup to `/health` HTTP 200:** **`1,436.1 ms`** (`backbone_loaded=False`, `cached_memory_banks=0`)
- **`GET /categories`:** `15` categories returned
- **First cold `POST /predict` (`bottle`, `.npy` bank):** `HTTP 200` | **`1,976.4 ms`** HTTP (`1,962.8 ms` inference incl. backbone & bank load) | `17.6 KB`
- **Warm `POST /predict` (`bottle`, `n = 5`):** mean **`79.8 ms`** HTTP (`median=71.7 ms`, `min=71.0 ms`, `max=104.8 ms`) | mean inference **`71.7 ms`**
- **Category switch `POST /predict` (`cable`, `.pt` bank):** `HTTP 200` | **`111.2 ms`** HTTP (`104.5 ms` inference incl. first-time `.pt` load)
- **Invalid request (`category=bad_cat`):** `HTTP 400`, `error_code=INFERENCE_ERROR`
- **Warm `GET /health`:** `backbone_loaded=True`, `cached_memory_banks=2` (`bottle` + `cable`)

### Sequential Batch Benchmark (`bottle`, `mps`)

| Batch Size | Visuals | HTTP Status | Total (ms) | Avg / Image (ms) | Succeeded / Failed | Payload (KB) |
| ---: | :---: | :---: | ---: | ---: | :---: | ---: |
| `1` | OFF | 200 | `66.7` | `66.7` | `1 / 0` | `0.9` |
| `2` | OFF | 200 | `134.3` | `67.1` | `2 / 0` | `1.7` |
| `4` | OFF | 200 | `260.6` | `65.2` | `4 / 0` | `3.3` |
| `8` | OFF | 200 | `516.1` | `64.5` | `8 / 0` | `6.6` |
| `16` | OFF | 200 | `1,039.9` | `65.0` | `16 / 0` | `13.1` |
| `1` | ON | 200 | `75.6` | `75.6` | `1 / 0` | `18.0` |
| `2` | ON | 200 | `141.1` | `70.5` | `2 / 0` | `36.1` |
| `4` | ON | 200 | `299.0` | `74.8` | `4 / 0` | `71.9` |

Scaling is strictly **linear** (`~65 ms/img` without visuals, `~71–76 ms/img` with PNG visuals). Omitting visuals cuts payload size by **~20×** (`0.9 KB` vs `18.0 KB` per image).

## 4. Resource Reuse & MPS Reliability
- Backbone loaded **exactly once** (`load_count == 1`), stays in `eval()` mode with all parameters frozen (`requires_grad == False`).
- Memory banks cached lazily per category (`bottle`: `load_count == 1`, `cable`: `load_count == 1`).
- Sequential MPS inference is deterministic (`|s1 - s2| < 1e-6`) and stable across repeated single and batch calls.
- CPU fallback (`IDC_DEVICE=cpu`) verified via config test. CUDA was **not** tested on this machine.

## 5. Inference Timeout Audit (`inference_timeout_sec`)
- **Finding:** PyTorch/MPS kernel execution cannot be safely force-cancelled from a Python `asyncio` task or background thread. Cancelling a wrapper coroutine would leave the underlying MPS computation running and risk corrupting device state or leaking memory.
- **Decision:** Keep `inference_timeout_sec` as a documented configuration bound rather than implementing unsafe cancellation.
- **Recommended production design:** Run inference inside a supervised worker process (e.g., Gunicorn/Uvicorn worker timeout or dedicated inference subprocess pool) where hung workers can be cleanly terminated and restarted.

## 6. CORS Readiness (Minimal Change Applied)
- Added opt-in `cors_allow_origins: tuple[str, ...] = ()` (`IDC_CORS_ALLOW_ORIGINS`) in `app/backend/config.py`.
- `CORSMiddleware` is enabled in `app/backend/main.py` **only when** explicit `http://` or `https://` origins are configured.
- Wildcard `*` is explicitly rejected by validation.
- Default behavior keeps CORS **disabled**.
- Frontend dev example: `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`.

## 7. Files Created / Modified
- **Modified:** `app/backend/config.py`, `app/backend/main.py`, `.env.example` (opt-in CORS allow-list only)
- **Created:** `tests/phase5/test_backend_integration.py`
- **Created:** `docs/phase5/PHASE5_BACKEND_INTEGRATION_PERFORMANCE_REPORT.md`

## 8. Remaining Limitations
- Single-worker sequential MPS inference only (no parallel GPU batching).
- Timeout is not actively enforced in-process (recommended for worker-level supervision).
- Real factory latency / sustained load / CUDA hardware have not been benchmarked.
- Zero notebooks, checkpoints, memory banks, calibration artifacts, validation arrays, or PatchCore scoring logic modified.
