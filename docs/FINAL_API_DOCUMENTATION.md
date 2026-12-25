# Final API Documentation

Base URL (local default): `http://127.0.0.1:8000` (no `/api/v1` prefix).
Interactive docs: `/docs` (Swagger UI) and `/redoc`.

---

## 1. `GET /health`
Returns backend status without loading model weights or memory banks.
- **Response (`200`, `HealthResponse`):**
```json
{
  "status": "ok",
  "app_name": "Industrial Defect Classification API",
  "app_version": "0.1.0",
  "device": "mps",
  "backbone_loaded": false,
  "cached_memory_banks": 0,
  "supported_categories_count": 15
}
```

---

## 2. `GET /categories`
Lists all 15 supported MVTec AD categories and available options.
- **Response (`200`, `CategoriesResponse`):**
  - `categories`: list of `{name, category_type ("Object"|"Texture"), memory_bank_available, calibration_available}`
  - `supported_calibration_methods`: `["global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"]`
  - `supported_post_processing_methods`: `["none", "cc_min64"]`

---

## 3. `POST /predict`
Runs single-image PatchCore anomaly detection and localization (`multipart/form-data`).
- **Required fields:** `category` (`str`), `file` (`UploadFile`)
- **Optional fields:** `calibration_method` (default `global_pooled_p99`), `post_processing` (default `none`), `include_heatmaps` (default `true`), `include_masks` (default `true`)
- **Upload limits:** `10.0 MB` max per file, `40 MP` max pixel count, allowed extensions `.png`, `.jpg`, `.jpeg`, `.bmp`, `.tif`, `.tiff` (verified by both extension and actual PIL format).
- **Example request:**
```bash
curl -X POST http://127.0.0.1:8000/predict \
  -F "category=bottle" \
  -F "calibration_method=global_pooled_p99" \
  -F "post_processing=none" \
  -F "file=@sample.png"
```
- **Response (`200`, `PredictionResponse`):** `prediction_id`, `category`, `anomaly_score`, `image_threshold` (nullable), `pixel_threshold` (nullable), `is_anomalous` (`true` | `false` | `null` when uncalibrated), `calibration_status` (`"calibrated"` | `"uncalibrated"`), `calibration_method`, `post_processing`, `anomalous_pixel_pct`, `connected_components`, `image_width`, `image_height`, `patch_grid_width` (`48`), `patch_grid_height` (`48`), `inference_ms`, `device`, `model_info`, `heatmap`, `post_processed_heatmap`, `binary_mask`, `post_processed_mask`.

---

## 4. `POST /predict/batch`
Runs sequential MPS-safe inspection on `1` to `16` (`max_batch_size`) images sharing one `category` (`multipart/form-data`).
- **Required fields:** `category` (`str`), `files` (`list[UploadFile]`)
- **Optional fields:** `calibration_method`, `post_processing`, `include_heatmaps` (`true`), `include_masks` (`true`)
- **Example request:**
```bash
curl -X POST http://127.0.0.1:8000/predict/batch \
  -F "category=bottle" \
  -F "include_heatmaps=false" \
  -F "include_masks=false" \
  -F "files=@img1.png" \
  -F "files=@img2.png"
```
- **Response (`200`, `BatchPredictionResponse`):** `total`, `succeeded`, `failed`, and upload-ordered `results` (`{filename, status ("ok"|"error"), prediction, error}`). Individual bad images isolate cleanly as `status: "error"` without failing valid items.

---

## 5. Error Handling
Structured `ErrorResponse` (`{error_code, message, request_id}`):
- `400 INVALID_IMAGE` — empty, oversized, spoofed, corrupted, or unsupported extension
- `400 INVALID_CALIBRATION` — unsupported calibration method
- `400 INFERENCE_ERROR` — invalid category, post-processing, batch size `> 16`, or inference error
- `503 MODEL_UNAVAILABLE` / `MEMORY_BANK_UNAVAILABLE`
- `500 SERIALIZATION_ERROR`
- *Note:* FastAPI `422` missing-field errors and malformed multipart `400` errors currently return `{"detail": ...}`.
