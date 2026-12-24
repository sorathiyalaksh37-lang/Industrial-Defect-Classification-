# Phase 5 – Step 5.6: Backend Image Preprocessing Report

## 1. Reference & Key Difference vs. Phase 3
- **Reference:** `notebooks/03_model_architecture.ipynb`, Cell 144 (`preprocess_patchcore_image`).
- **Difference documented:** Phase 3's CNN Autoencoder used `zero_one` scaling (`[0, 1]`). **PatchCore** (used to build all 15 memory banks) applies **ImageNet mean/std normalization** on top of `[0, 1]` scaling. This backend pipeline matches PatchCore **exactly**.

## 2. Exact Preprocessing Sequence (`app/backend/preprocessing.py`)
1. Validate upload byte size (`<= max_upload_size_bytes`), extension (if filename given), actual PIL format, and pixel count (`<= 40 MP`).
2. Decode image (`img.load()`) without mutating the original input.
3. Convert to **RGB** (`img.convert("RGB")`), handling RGB, grayscale (`L`), and `RGBA`.
4. Resize to **`384 × 384`** using **`PIL.Image.BILINEAR`**.
5. Scale `float32` array to `[0, 1]` and permute to `[3, 384, 384]`.
6. Normalize with ImageNet `mean = [0.485, 0.456, 0.406]`, `std = [0.229, 0.224, 0.225]`.
7. Add batch dimension → **`[1, 3, 384, 384]`**, dtype **`torch.float32`**, finite-checked.
- Optional `return_raw_tensor=True` also returns `[3, 384, 384]` in `[0, 1]` for heatmap overlay rendering.
- No random augmentation or training transforms are applied.

## 3. Numerical Range (Normalized)
- **Black `(0, 0, 0)`:** `[-2.1179, -2.0357, -1.8044]` per channel.
- **White `(255, 255, 255)`:** `[+2.2489, +2.4286, +2.6400]` per channel.

## 4. Security Validation & Custom Exceptions
- `EmptyImageError` — empty bytes.
- `OversizedImageError` — upload size exceeds `max_upload_size_mb` or image exceeds `40 MP`.
- `UnsupportedImageFormatError` — disallowed file extension **or spoofed actual PIL format** (e.g., WebP renamed to `.png`).
- `CorruptedImageError` — non-image bytes, invalid PIL type, zero dimensions, or non-finite output.

## 5. Test Results
- `pytest -v tests/phase5/test_preprocessing.py`: **`6 passed in 2.27s`** (synthetic PIL images & in-memory bytes only; zero MVTec dataset images loaded).

## 6. Files Created & Preservation
- `app/backend/preprocessing.py`
- `tests/phase5/test_preprocessing.py`
- `docs/phase5/PHASE5_PREPROCESSING_REPORT.md`
- Zero notebooks, checkpoints, memory banks, validation arrays, or calibration files modified.
- Zero anomaly scoring, inference orchestration, or API endpoints created.
