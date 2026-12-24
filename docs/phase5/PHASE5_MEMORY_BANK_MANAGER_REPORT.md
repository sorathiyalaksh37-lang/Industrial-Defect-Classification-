# Phase 5 – Step 5.5: PatchCore Memory Bank Manager Report

## 1. Architecture & Loading Strategy
- **File:** `app/backend/memory_bank_manager.py` (`PatchCoreMemoryBankManager`, `MemoryBankError`)
- **Strategy:** **Lazy on-demand CPU caching** with thread-safe double-checked locking (`threading.Lock`).
  - **Why lazy + CPU cache:** Fast startup (zero disk I/O until a category is requested), predictable memory usage (`391.50 MB` total if all 15 are cached), avoids pinning all 15 banks on GPU/MPS VRAM, and avoids reloading from disk on repeated requests (`load_count == 1`).
  - Optional `preload_all()` is provided for deployments that prefer eager startup loading.
- **Safe deserialization:** `.pt` files are loaded with `torch.load(path, map_location="cpu", weights_only=True)`. `.npy` files are loaded with `np.load(path)` and copied to contiguous `torch.float32` tensors.
- If `device` is passed to `get_memory_bank(category, device=...)`, a tensor on that device is returned while the cached master copy remains on CPU.

## 2. All 15 Categories Verified

| Category | Format | Tensor Shape | Dtype | Memory (MB) | Load Count |
| :--- | :---: | :---: | :---: | ---: | ---: |
| `bottle` | `.npy` | `(3848, 1536)` | `torch.float32` | 22.55 | 1 |
| `cable` | `.pt` | `(4124, 1536)` | `torch.float32` | 24.16 | 1 |
| `capsule` | `.npy` | `(4032, 1536)` | `torch.float32` | 23.62 | 1 |
| `hazelnut` | `.pt` | `(7188, 1536)` | `torch.float32` | 42.12 | 1 |
| `metal_nut` | `.npy` | `(4055, 1536)` | `torch.float32` | 23.76 | 1 |
| `pill` | `.npy` | `(4908, 1536)` | `torch.float32` | 28.76 | 1 |
| `screw` | `.npy` | `(5898, 1536)` | `torch.float32` | 34.56 | 1 |
| `toothbrush` | `.npy` | `(1106, 1536)` | `torch.float32` | 6.48 | 1 |
| `transistor` | `.npy` | `(3917, 1536)` | `torch.float32` | 22.95 | 1 |
| `zipper` | `.npy` | `(4424, 1536)` | `torch.float32` | 25.92 | 1 |
| `carpet` | `.pt` | `(5161, 1536)` | `torch.float32` | 30.24 | 1 |
| `grid` | `.npy` | `(4861, 1536)` | `torch.float32` | 28.48 | 1 |
| `leather` | `.pt` | `(4516, 1536)` | `torch.float32` | 26.46 | 1 |
| `tile` | `.npy` | `(4239, 1536)` | `torch.float32` | 24.84 | 1 |
| `wood` | `.npy` | `(4539, 1536)` | `torch.float32` | 26.60 | 1 |

- **Total cached tensor memory (all 15):** **`391.50 MB`**

## 3. Validation Rules Enforced
1. Category must be in `settings.supported_categories` (otherwise `MemoryBankError`).
2. Bank file must exist and have suffix `.npy` or `.pt`.
3. Tensor must be 2D `[K, 1536]` with `K > 0` (rejects empty banks & wrong feature dimension).
4. Dtype normalized to `torch.float32`.
5. All values must be finite (rejects `NaN` and `Inf`).

## 4. Test Results
- `pytest -v tests/phase5/test_memory_bank_manager.py`: **`6 passed in 1.13s`**
  1. All 15 categories discoverable & loadable (`shape`, `dtype`, `finite`, `cpu`).
  2. `.npy` (`bottle`) and `.pt` (`cable`) loading work and reuse cache (`load_count == 1`).
  3. Unknown category raises `MemoryBankError`.
  4. Wrong feature dim (`512`) rejected.
  5. Empty bank (`0` rows) rejected.
  6. `NaN` and `Inf` values rejected.

## 5. Files Created & Preservation
- `app/backend/memory_bank_manager.py`
- `tests/phase5/test_memory_bank_manager.py`
- `docs/phase5/PHASE5_MEMORY_BANK_MANAGER_REPORT.md`
- Zero original memory banks, checkpoints, notebooks, or calibration files modified.
- Zero inference pipelines or API endpoints created.

## 6. Limitations
- Cache has no LRU eviction limit yet; if deployed on very low-RAM hardware, `clear_cache()` or a bounded LRU policy should be used.
- Does not yet handle threshold loading, preprocessing, or nearest-neighbor scoring (scheduled for subsequent Phase 5 steps).
