/**
 * TypeScript type definitions for backend API request and response schemas.
 * Maps directly to Pydantic v2 models in app/backend/schemas.py.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 */

// ============================================================================
// Enums and Literal Types
// ============================================================================

/**
 * Supported calibration methods (must match backend CalibrationMethod).
 */
export type CalibrationMethod =
  | 'global_pooled_p99'
  | 'img_bal_p99_cov95'
  | 'robust_med_2mad';

/**
 * Supported post-processing methods (must match backend PostProcessingMethod).
 */
export type PostProcessingMethod = 'none' | 'cc_min64';

/**
 * Category types in MVTec AD dataset.
 */
export type CategoryType = 'Object' | 'Texture';

/**
 * Calibration status indicator.
 */
export type CalibrationStatus = 'calibrated' | 'uncalibrated';

/**
 * Batch prediction item status.
 */
export type BatchItemStatus = 'ok' | 'error';

/**
 * Health check status.
 */
export type HealthStatus = 'ok' | 'degraded';

// ============================================================================
// Error Response
// ============================================================================

/**
 * Structured error response returned by backend exception handlers.
 * Maps to ErrorResponse in schemas.py.
 */
export interface ErrorResponse {
  error_code: string;
  message: string;
  request_id: string | null;
}

// ============================================================================
// Health Endpoint
// ============================================================================

/**
 * Response from GET /health endpoint.
 * Maps to HealthResponse in schemas.py.
 */
export interface HealthResponse {
  status: HealthStatus;
  app_name: string;
  app_version: string;
  device: string;
  backbone_loaded: boolean;
  cached_memory_banks: number;
  supported_categories_count: number;
}

// ============================================================================
// Categories Endpoint
// ============================================================================

/**
 * Individual category metadata.
 * Maps to CategoryItem in schemas.py.
 */
export interface CategoryItem {
  name: string;
  category_type: CategoryType;
  memory_bank_available: boolean;
  calibration_available: boolean;
}

/**
 * Response from GET /categories endpoint.
 * Maps to CategoriesResponse in schemas.py.
 */
export interface CategoriesResponse {
  categories: CategoryItem[];
  supported_calibration_methods: string[];
  supported_post_processing_methods: string[];
}

// ============================================================================
// Prediction Payloads
// ============================================================================

/**
 * Base64-encoded PNG heatmap with score range metadata.
 * Maps to HeatmapPayload in schemas.py.
 */
export interface HeatmapPayload {
  mime_type: 'image/png';
  width: number;
  height: number;
  data_base64: string;
  score_min: number;
  score_max: number;
  colormap: string;
}

/**
 * Base64-encoded PNG binary mask.
 * Maps to MaskPayload in schemas.py.
 */
export interface MaskPayload {
  mime_type: 'image/png';
  width: number;
  height: number;
  data_base64: string;
}

/**
 * Public model metadata (safe for client exposure).
 * Maps to ModelInfoPublic in schemas.py.
 */
export interface ModelInfoPublic {
  backbone: string;
  weights: string;
  feature_layers: string[];
  feature_dim: number;
  memory_bank_shape: number[];
  gaussian_sigma: number;
}

// ============================================================================
// Prediction Response
// ============================================================================

/**
 * Response from POST /predict endpoint (single-image inspection).
 * Maps to PredictionResponse in schemas.py.
 *
 * IMPORTANT: is_anomalous can be null when calibration is unavailable.
 */
export interface PredictionResponse {
  prediction_id: string;
  category: string;
  anomaly_score: number;
  image_threshold: number | null;
  pixel_threshold: number | null;
  is_anomalous: boolean | null; // null when uncalibrated
  calibration_status: CalibrationStatus;
  calibration_method: CalibrationMethod;
  post_processing: PostProcessingMethod;
  anomalous_pixel_pct: number | null;
  connected_components: number | null;
  image_width: number;
  image_height: number;
  patch_grid_width: number;
  patch_grid_height: number;
  inference_ms: number;
  device: string;
  model_info: ModelInfoPublic;
  heatmap: HeatmapPayload | null;
  post_processed_heatmap: HeatmapPayload | null;
  binary_mask: MaskPayload | null;
  post_processed_mask: MaskPayload | null;
}

// ============================================================================
// Batch Prediction Response
// ============================================================================

/**
 * Individual item in batch prediction results.
 * Maps to BatchPredictionItem in schemas.py.
 */
export interface BatchPredictionItem {
  filename: string;
  status: BatchItemStatus;
  prediction: PredictionResponse | null; // Present when status === 'ok'
  error: ErrorResponse | null; // Present when status === 'error'
}

/**
 * Response from POST /predict/batch endpoint (batch inspection).
 * Maps to BatchPredictionResponse in schemas.py.
 */
export interface BatchPredictionResponse {
  total: number;
  succeeded: number;
  failed: number;
  results: BatchPredictionItem[];
}

// ============================================================================
// Request Parameter Types
// ============================================================================

/**
 * Parameters for POST /predict (single-image prediction).
 */
export interface PredictImageParams {
  category: string;
  file: File;
  calibration_method?: CalibrationMethod;
  post_processing?: PostProcessingMethod;
  include_heatmaps?: boolean;
  include_masks?: boolean;
}

/**
 * Parameters for POST /predict/batch (batch prediction).
 */
export interface PredictBatchParams {
  category: string;
  files: File[];
  calibration_method?: CalibrationMethod;
  post_processing?: PostProcessingMethod;
  include_heatmaps?: boolean;
  include_masks?: boolean;
}
