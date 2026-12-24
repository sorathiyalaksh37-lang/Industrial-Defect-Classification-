# Phase 5 – Step 5.3: Backend Configuration Report

## 1. Configuration Architecture
- Implemented in `app/backend/config.py` using **Pydantic v2 `BaseModel`** + explicit `from_env()` loader using `os.environ`.
- **Design decision:** `pydantic-settings` is not installed in `.venv`. Using `pydantic.BaseModel` (`2.14.4`) + `os.environ` avoids installing extra dependencies while preserving full type/constraint validation and readable error messages.
- **No model loading:** `BackendSettings` never loads `wide_resnet50_2` weights or memory banks on initialization.

## 2. Supported Settings & Defaults

| Setting | Env Override | Default |
| :--- | :--- | :--- |
| `app_name` | `IDC_APP_NAME` | `"Industrial Defect Classification API"` |
| `app_version` | `IDC_APP_VERSION` | `"0.1.0"` |
| `debug` | `IDC_DEBUG` | `True` |
| `project_root` | `IDC_PROJECT_ROOT` | Repository root (`Path`) |
| `checkpoint_dir` | `IDC_CHECKPOINT_DIR` | `<root>/models/checkpoints` |
| `memory_bank_base_dir` | `IDC_MEMORY_BANK_BASE_DIR` | `<root>/results/metrics/model_architecture` |
| `calibration_dir` | `IDC_CALIBRATION_DIR` | `<root>/results/metrics/model_architecture/patchcore_calibration_analysis` |
| `require_dirs_exist` | `IDC_REQUIRE_DIRS_EXIST` | `False` |
| `backbone` | — | `"wide_resnet50_2"` |
| `pretrained_weights` | — | `"IMAGENET1K_V1"` |
| `feature_layers` | — | `("layer2", "layer3")` |
| `feature_dim` | — | `1536` |
| `image_size` | `IDC_IMAGE_SIZE` | `384` |
| `gaussian_sigma` | — | `4.0` |
| `device_preference` | `IDC_DEVICE` | `"auto"` (`cuda -> mps -> cpu`) |
| `default_calibration_method` | `IDC_DEFAULT_CALIBRATION` | `"global_pooled_p99"` |
| `default_post_processing` | `IDC_DEFAULT_POST_PROCESSING` | `"none"` |
| `max_upload_size_mb` | `IDC_MAX_UPLOAD_SIZE_MB` | `10.0` |
| `max_batch_size` | `IDC_MAX_BATCH_SIZE` | `16` |
| `allowed_image_extensions` | `IDC_ALLOWED_EXTENSIONS` | `(".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff")` |
| `inference_timeout_sec` | `IDC_INFERENCE_TIMEOUT_SEC` | `30.0` |

## 3. Device Selection Logic
- `resolve_torch_device("auto")` checks `torch.cuda.is_available()` → `torch.backends.mps.is_available()` → `"cpu"`.
- Verified active device on this machine: **`mps`**.

## 4. Calibration & Post-Processing Candidates (Development Only)
- **Calibration (`default_calibration_method`):** `global_pooled_p99`, `img_bal_p99_cov95`, `robust_med_2mad`. None is declared production-approved.
- **Post-processing (`default_post_processing`):** `none`, `cc_min64`. Optional and configurable.

## 5. Verified Paths & `.gitignore`
- All 4 default directories verified present on disk.
- `get_memory_bank_path()` verified for both `.pt` (`cable`) and `.npy` (`bottle`).
- `.env` is already present in `.gitignore` (no edit required). `.env.example` created with documented non-secret defaults.

## 6. Test Results
- `tests/phase5/test_config.py`: **`7 passed in 0.79s`**
  1. Default settings load successfully.
  2. Device selection works (`auto`, `cpu`, invalid rejected).
  3. Environment-variable overrides work.
  4. Invalid calibration method rejected.
  5. Invalid post-processing method rejected.
  6. Invalid numeric & extension settings rejected.
  7. Missing optional directories allowed when `require_dirs_exist=False`, rejected when `True`.

## 7. Files Created
- `app/backend/__init__.py`
- `app/backend/config.py`
- `.env.example`
- `tests/phase5/test_config.py`
- `docs/phase5/PHASE5_CONFIGURATION_REPORT.md`
