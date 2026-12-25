# Phase 7 – Step 7.6: Performance and Resource Test Report

> **Scope:** Controlled local performance and resource measurement on Apple Silicon (`Apple M4`, `mps`). Zero source files, notebooks, checkpoints, memory banks, thresholds, package manifests, or `.env` files were modified. No official test-set accuracy evaluations or uncontrolled load tests were run.

---

## 1. Executive Summary
- **All Step 7.6 performance & resource checks PASSED.**
- **Cold startup:** `1,472.6 ms` to `/health` HTTP 200; first cold `POST /predict` (`bottle/train/good/009.png`) took `1,450.5 ms` HTTP (`1,410.4 ms` inference incl. lazy backbone + bank load).
- **Warm single-image (`n = 10`):** **`82.3 ms`** mean HTTP (`81.4 ms` median, `87.3 ms` p95, `std = 3.1 ms`); **`62.6 ms`** mean backend `inference_ms`.
- **Batch throughput (warm, visuals OFF, `bs=16`):** `1,159.8 ms` total → **`13.80 img/s`** (`72.5 ms/img` HTTP, `13.2 KB` payload).
- **MPS & CPU memory:** Zero memory growth across 10 repeated inferences (`286.10 MB` MPS allocated, `1,188.70 MB` MPS driver allocated, `725.1 MB` peak RSS, `0.00e+00` score spread).
- **Frontend build (`dist/`):** `448 KB` total (`index-CaJ2793m.js` `389 KB` / `398.10 kB`, `index-BU8mWANg.css` `29 KB` / `29.36 kB`).

---

## 2. Test Hardware & Software Environment
- **Hardware:** `Mac16,12`, **Apple M4**, **16 GB** unified RAM
- **OS:** macOS `26.5.2` (Build `25F84`)
- **Backend:** Python `3.13.9` (`.venv`), PyTorch `2.16.0` (`MPS = True`, `CUDA = False`), torchvision `0.29.2`, FastAPI `0.168.4`, Uvicorn `0.58.0`, Pydantic `2.14.4`
- **Frontend:** Node `v25.4.0`, npm `11.7.0`, Vite `8.4.6`, React `19.3.1`, TypeScript `7.1.2`, Tailwind CSS `4.3.5`
- **Test image:** `data/raw/mvtec_anomaly_detection/bottle/train/good/009.png` (`900 × 900` RGB PNG, `535,636` bytes, validation split). *Reused across batch tests (disclosed).*

---

## 3. Architecture & Bottleneck Overview
- **Backbone:** Frozen `wide_resnet50_2` (`layer2` + `layer3`, `1536`-dim, `48 × 48` grid = `2,304` patches/image).
- **Nearest-neighbor scoring:** Chunked `torch.cdist` (`chunk_size=512`) on MPS, bilinear upsampling `384 × 384`, Gaussian smoothing (`sigma=4.0`), optional base64 PNG rendering.
- **Primary bottlenecks:** (1) `wide_resnet50_2` forward pass (~56% of warm inference), (2) `torch.cdist` against `[K, 1536]` bank (~30%), and (3) base64 PNG encoding + JSON payload size when visuals are enabled (~18–87 KB/image).

---

## 4. Backend Startup & Cold-Start Measurements

| Phase | Measured Value | Notes |
| :--- | ---: | :--- |
| Backend process startup to `/health` `200` | `1,472.6 ms` | Lazy startup (`backbone_loaded=False`) |
| Backbone load (`wide_resnet50_2` -> `mps`, in-process) | `897.0 ms` | Loaded once from Torch Hub cache |
| `bottle` memory bank load + CPU→MPS transfer (in-process) | `36.2 ms` | `22.55 MB` `.npy` |
| First in-process `predict_bytes` (warmed components) | `991.8 ms` | Includes first MPS kernel compilation |
| First live HTTP `POST /predict` (cold server) | **`1,450.5 ms`** | `1,410.4 ms` `inference_ms` + HTTP/PNG (`86.6 KB`) |

---

## 5. Warm Single-Image Latency (`n = 10`, `bottle/train/good/009.png`, Visuals ON)

| Metric | Mean | Median | Min | Max | P95 | Std |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Total HTTP Request (ms)** | **`82.3`** | `81.4` | `79.4` | `88.2` | `87.3` | `3.1` |
| **Backend `inference_ms`** | **`62.6`** | `62.0` | `61.3` | `65.8` | `65.0` | `1.5` |

---

## 6. Batch Performance & Throughput (Warm, `009.png` Reused)

| Batch Size | Visuals | HTTP | Total (ms) | Avg HTTP / Img (ms) | Avg Infer / Img (ms) | Throughput (img/s) | Succeeded / Failed | Payload (KB) |
| ---: | :---: | :---: | ---: | ---: | ---: | ---: | :---: | ---: |
| `1` | OFF | 200 | `74.6` | `74.6` | `62.3` | `13.41` | `1 / 0` | `0.9` |
| `4` | OFF | 200 | `292.0` | `73.0` | `61.9` | `13.70` | `4 / 0` | `3.3` |
| `8` | OFF | 200 | `576.7` | `72.1` | `61.3` | `13.87` | `8 / 0` | `6.6` |
| `16` | OFF | 200 | `1,159.8` | `72.5` | `61.7` | **`13.80`** | `16 / 0` | `13.2` |
| `1` | ON | 200 | `83.7` | `83.7` | `64.5` | `11.95` | `1 / 0` | `86.7` |
| `4` | ON | 200 | `330.8` | `82.7` | `63.7` | `12.09` | `4 / 0` | `346.7` |

*(Throughput scales linearly because batch execution is intentionally sequential on MPS.)*

---

## 7. CPU & MPS Memory Measurements (In-Process, `torch.mps` + `ru_maxrss`)

| Stage | MPS Allocated | MPS Driver Allocated | MPS Recommended Max | Peak Process RSS |
| :--- | ---: | ---: | ---: | ---: |
| `before_init` | `0.00 MB` | `0.45 MB` | `12,124.2 MB` | `334.8 MB` |
| `after_engine_init` (lazy) | `0.00 MB` | `0.45 MB` | `12,124.2 MB` | `340.0 MB` |
| `after_backbone_load` | `263.10 MB` | `1,136.47 MB` | `12,124.2 MB` | `725.1 MB` |
| `after_bottle_bank_to_mps` | `286.10 MB` | `1,136.47 MB` | `12,124.2 MB` | `725.1 MB` |
| `after_first_inference` | `286.10 MB` | `1,188.70 MB` | `12,124.2 MB` | `725.1 MB` |
| `after_10_repeated_inferences` | **`286.10 MB`** | **`1,188.70 MB`** | `12,124.2 MB` | **`725.1 MB`** |

*(Allocated memory tracks live PyTorch MPS tensors; driver-allocated memory reflects Metal buffer pool reservations, not total system GPU usage.)*

---

## 8. Memory-Bank Storage Analysis (All 15 Categories)
- **Count:** `15` banks (`11` `.npy`, `4` `.pt`: `cable`, `hazelnut`, `carpet`, `leather`).
- **Total disk storage:** **`391.51 MB`** (matches Phase 5 Step 5.1/5.5 reports).
- **Sizes range from:** `6.48 MB` (`toothbrush`) to `42.12 MB` (`hazelnut`); `bottle` = `22.55 MB`.
- **Loading behavior:** Lazy on-demand CPU cache (`PatchCoreMemoryBankManager`); only requested categories load into RAM and transfer to MPS during inference.

---

## 9. Repeated Inference Stability
- `10` sequential inferences on `009.png`: **`PASS`** — `0` exceptions, `0` NaN/Inf values, **`0.00e+00`** score spread (`1.671631`), `0.00 MB` MPS or RSS memory growth.

---

## 10. Frontend Bundle Analysis (`app/frontend/dist/`, built in Step 7.2 in `200ms`)
- **Total `dist/` size:** **`448 KB`** (`4` top-level/asset files: `index.html` `458 B`, `favicon.svg` `9.3 KB`, `icons.svg` `4.9 KB`, `assets/index-BU8mWANg.css` `29 KB` / `29.36 kB` gzip `6.14 kB`, `assets/index-CaJ2793m.js` `389 KB` / `398.10 kB` gzip `121.66 kB`).
- **Code splitting:** Single JS bundle (no `React.lazy` route splitting yet; includes `recharts`, `lucide-react`, `react-router-dom`, `axios`).
- **Browser rendering performance:** **NOT VERIFIED** (Chrome remote debugging unavailable).

---

## 11. Bottlenecks & Prioritized Optimization Recommendations (Not Applied)
- **High priority:**
  1. Keep `include_heatmaps=false` / `include_masks=false` default on batch requests (already done in `BatchInspectionPage.tsx`, cuts payload `~65×` on `900×900`->`384×384` PNGs).
  2. Cache the MPS-resident memory bank for the active category so it isn't copied CPU→MPS on every request (`memory_bank_manager.get_memory_bank(cat, device=device)` currently calls `.to(device)` each call).
- **Medium priority:**
  3. Optional startup warmup (`model_manager.load()` + dummy `[1,3,384,384]` pass) to eliminate the `~1.45 s` cold first-request penalty.
  4. Route-level code splitting (`React.lazy`) for `BatchInspectionPage` / `Recharts`.
- **Low priority:**
  5. Optional half-precision (`float16`) evaluation only after validating numerical equivalence with Phase 4 thresholds.

---

## 12. Limitations & Preservation Audit
- Controlled single-client local measurements on Apple M4 (`16 GB`) — **not** production concurrency guarantees or CUDA benchmarks.
- Zero Phase 1–6 source files, notebooks, checkpoints, memory banks, thresholds, package manifests, or `.env` files modified. Temporary server stopped cleanly. Nothing committed or pushed to GitHub.
- **Step 7.6 Status:** **PASS** (Backend & bundle measurements complete; browser rendering **NOT VERIFIED**).
