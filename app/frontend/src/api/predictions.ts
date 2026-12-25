/**
 * Prediction API endpoints.
 * POST /predict - Single-image anomaly detection
 * POST /predict/batch - Batch anomaly detection
 *
 * Phase 6 - Step 6.3: API Client Implementation
 */

import type {
  BatchPredictionResponse,
  PredictBatchParams,
  PredictImageParams,
  PredictionResponse,
} from '../types/api';
import { API_CONFIG } from '../config/constants';
import { handleApiError } from '../utils/apiError';
import { apiClient } from './client';

/**
 * Run single-image anomaly detection and localization.
 *
 * Uploads an image file using multipart/form-data and returns:
 * - Anomaly score and decision (normal/anomalous/uncalibrated)
 * - Base64-encoded heatmaps and masks (optional)
 * - Calibration thresholds and metadata
 * - Model inference details
 *
 * @param params - Prediction parameters
 * @param params.category - MVTec AD category (e.g., 'bottle', 'cable')
 * @param params.file - Image file to inspect
 * @param params.calibration_method - Optional calibration method (default: 'global_pooled_p99')
 * @param params.post_processing - Optional post-processing (default: 'none')
 * @param params.include_heatmaps - Include heatmap visualizations (default: true)
 * @param params.include_masks - Include binary masks (default: true)
 *
 * @returns Promise resolving to PredictionResponse
 * @throws ApiError with structured error information
 *
 * @example
 * ```typescript
 * const result = await predictImage({
 *   category: 'bottle',
 *   file: imageFile,
 *   calibration_method: 'global_pooled_p99',
 *   post_processing: 'none',
 *   include_heatmaps: true,
 *   include_masks: true,
 * });
 *
 * console.log('Anomaly score:', result.anomaly_score);
 * console.log('Decision:', result.is_anomalous);
 * console.log('Heatmap:', result.heatmap?.data_base64);
 * ```
 */
export async function predictImage(
  params: PredictImageParams
): Promise<PredictionResponse> {
  try {
    // Construct FormData for multipart/form-data upload
    const formData = new FormData();
    formData.append('category', params.category);
    formData.append('file', params.file);

    // Optional parameters (backend uses defaults if not provided)
    if (params.calibration_method !== undefined) {
      formData.append('calibration_method', params.calibration_method);
    }
    if (params.post_processing !== undefined) {
      formData.append('post_processing', params.post_processing);
    }
    if (params.include_heatmaps !== undefined) {
      formData.append('include_heatmaps', String(params.include_heatmaps));
    }
    if (params.include_masks !== undefined) {
      formData.append('include_masks', String(params.include_masks));
    }

    // Send multipart request
    // Note: Axios automatically sets Content-Type with boundary for FormData
    const response = await apiClient.post<PredictionResponse>(
      '/predict',
      formData
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}

/**
 * Run batch anomaly detection on multiple images.
 *
 * Uploads multiple image files (1-16) for sequential inspection.
 * All images must belong to the same category.
 *
 * Returns per-image results with error isolation:
 * - Successful predictions contain full PredictionResponse
 * - Failed predictions contain ErrorResponse with reason
 *
 * @param params - Batch prediction parameters
 * @param params.category - Shared MVTec AD category for all images
 * @param params.files - Array of image files (1 to maxBatchSize)
 * @param params.calibration_method - Optional calibration method
 * @param params.post_processing - Optional post-processing
 * @param params.include_heatmaps - Include heatmap visualizations (default: true)
 * @param params.include_masks - Include binary masks (default: true)
 *
 * @returns Promise resolving to BatchPredictionResponse
 * @throws ApiError with structured error information
 *
 * @example
 * ```typescript
 * const results = await predictBatch({
 *   category: 'bottle',
 *   files: [image1, image2, image3],
 *   calibration_method: 'global_pooled_p99',
 *   include_heatmaps: false,
 *   include_masks: false,
 * });
 *
 * console.log('Total:', results.total);
 * console.log('Succeeded:', results.succeeded);
 * console.log('Failed:', results.failed);
 *
 * results.results.forEach(item => {
 *   if (item.status === 'ok') {
 *     console.log(item.filename, 'Score:', item.prediction?.anomaly_score);
 *   } else {
 *     console.log(item.filename, 'Error:', item.error?.message);
 *   }
 * });
 * ```
 */
export async function predictBatch(
  params: PredictBatchParams
): Promise<BatchPredictionResponse> {
  try {
    // Validate batch size
    if (params.files.length === 0) {
      throw new Error('At least one image file must be provided');
    }
    if (params.files.length > API_CONFIG.maxBatchSize) {
      throw new Error(
        `Batch size (${params.files.length}) exceeds maximum allowed (${API_CONFIG.maxBatchSize})`
      );
    }

    // Construct FormData for multipart/form-data upload
    const formData = new FormData();
    formData.append('category', params.category);

    // Append all files with the same field name 'files'
    // Backend expects: files: list[UploadFile] = File(...)
    params.files.forEach((file) => {
      formData.append('files', file);
    });

    // Optional parameters
    if (params.calibration_method !== undefined) {
      formData.append('calibration_method', params.calibration_method);
    }
    if (params.post_processing !== undefined) {
      formData.append('post_processing', params.post_processing);
    }
    if (params.include_heatmaps !== undefined) {
      formData.append('include_heatmaps', String(params.include_heatmaps));
    }
    if (params.include_masks !== undefined) {
      formData.append('include_masks', String(params.include_masks));
    }

    // Send multipart request
    const response = await apiClient.post<BatchPredictionResponse>(
      '/predict/batch',
      formData
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}
