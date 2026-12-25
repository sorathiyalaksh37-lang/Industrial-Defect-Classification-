# Final Model Evaluation Summary

> **Evaluation Scope:** All official MVTec AD test metrics below were computed during Phase 4 exploratory development (`notebooks/03_model_architecture.ipynb`). No thresholds were tuned on official test data, and no new metrics were calculated in Phase 7.

---

## 1. Baseline Selection Decision
- **Selected Development Baseline:** **PatchCore** (frozen `wide_resnet50_2`, `Wide_ResNet50_2_Weights.IMAGENET1K_V1`, `layer2` + `layer3`, `1536`-dim, `1%` greedy k-center coreset with `128`-d random projection, `seed=42`).
- **Why CNN Autoencoder Was Not Selected:**
  - On `cable`, the trained `ConvAutoencoder` (`4,358,819` params) achieved only `0.4567` Image AUROC and `0.4769` Pixel AUROC because smooth missing-wire regions were reconstructed with *lower* MSE than normal textured wires.
  - On `bottle`, it reached `0.8817` Image AUROC and `0.0635` Pixel IoU, far behind PatchCore (`1.0000` Image AUROC, `0.3292` Pixel IoU).
  - PatchCore requires zero gradient training, generalizes cleanly across all 15 categories, and stores lightweight per-category memory banks (`391.51 MB` combined).

---

## 2. CNN Autoencoder vs. PatchCore (`bottle` & `cable`)

| Category | Model | Image AUROC | Image AP | Pixel AUROC | Pixel AP | Pixel Precision | Pixel Recall | Pixel Dice | Pixel IoU |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `bottle` | CNN Autoencoder | 0.8817 | 0.9637 | 0.6165 | 0.1351 | 0.2855 | 0.0755 | 0.1194 | 0.0635 |
| `bottle` | **PatchCore** | **1.0000** | **1.0000** | **0.9890** | **0.8163** | **0.3294** | **0.9987** | **0.4954** | **0.3292** |
| `cable` | CNN Autoencoder | 0.4567 | 0.6168 | 0.4769 | 0.0297 | 0.0518 | 0.0184 | 0.0272 | 0.0138 |
| `cable` | **PatchCore** | **0.9934** | **0.9961** | **0.9851** | **0.7087** | **0.3827** | **0.9324** | **0.5427** | **0.3724** |

---

## 3. PatchCore 15-Category Summary (Exploratory, Category-Level Means)

| Group | Categories | Img AUROC (Mean/Med) | Img AP (Mean/Med) | Pix AUROC (Mean/Med) | Pix AP (Mean/Med) | Pix Dice (Mean/Med) | Pix IoU (Mean/Med) | Pix Prec (Mean) | Pix Rec (Mean) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | ---: | ---: |
| **Object** | 10 | 0.9850 / 0.9953 | 0.9950 / 0.9973 | 0.9830 / 0.9899 | 0.6751 / 0.6685 | 0.4391 / 0.4985 | 0.3028 / 0.3320 | 0.3181 | 0.9393 |
| **Texture** | 5 | 0.9976 / 0.9992 | 0.9993 / 0.9997 | 0.9788 / 0.9888 | 0.5650 / 0.5485 | 0.2131 / 0.1399 | 0.1300 / 0.0752 | 0.1306 | 0.9875 |

- **Strongest Image AUROC (`1.0000`):** `bottle`, `hazelnut`, `leather`, `tile`.
- **Weakest Image AUROC:** `toothbrush` (`0.9417`, `n=12` val images), `pill` (`0.9523`), `screw` (`0.9744`).
- **Strongest Pixel IoU:** `metal_nut` (`0.6538`), `pill` (`0.4437`), `transistor` (`0.3883`).
- **Weakest Pixel IoU:** `leather` (`0.0247`), `grid` (`0.0614`), `screw` (`0.0721`) — driven by tight normal score distributions causing over-flagging at fixed `p99`.

---

## 4. Validation-Only Calibration & Post-Processing Findings
- **Validation/Test Separation:** All memory banks (`train/good/` `80%`) and thresholds (`train/good/` `20%` validation split) were derived strictly without official test images or masks.
- **Complete Validation Pixel Archive (`410.08 MB`, `float32`):** All 15 categories have `validation_pixel_scores.npy` (`0.00e+00` max `p99` diff vs saved scalar thresholds).
- **Calibration Candidates (Steps 4.24–4.25):** `global_pooled_p99` (lowest bootstrap CV `0.61%`–`0.67%`), `img_bal_p99_cov95` (reduces `p95` normal per-image FP from `2.95%–3.50%` to `~1.01%`), `robust_med_2mad` (`p95 = 1.06%–1.16%` with tighter bootstrap stability than `cov95`).
- **Post-Processing (Step 4.27):** Extra smoothing and small CC filters barely alter normal FP area (`<= 0.019%`); `cc_min64` reduces fragmentation (`3.43 → 2.49` mean CC/image) and remains optional.

---

## 5. Known Limitations
- Exploratory MVTec AD benchmark only (not certified on unseen factory data).
- Defect-wise CSVs missing for `hazelnut`, `carpet`, `leather`; `cable` PatchCore lacks saved image accuracy/F1/confusion matrix.
- Normal-only calibration measures false-positive behavior on normal images, not defect recall.
