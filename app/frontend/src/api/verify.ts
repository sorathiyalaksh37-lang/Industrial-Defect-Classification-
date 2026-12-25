/**
 * API Client Verification Script
 * Demonstrates that all API functions can be imported and have correct signatures.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 *
 * This file is for verification only and should not be included in production builds.
 */

import { getHealth, getCategories, predictImage, predictBatch } from './index';
import { ApiError } from '../utils/apiError';
import type {
  HealthResponse,
  CategoriesResponse,
  PredictionResponse,
  BatchPredictionResponse,
} from '../types/api';

/**
 * Verify that all API functions are properly typed and can be called.
 * This function is never executed - it's just for TypeScript verification.
 */
async function verifyApiSignatures() {
  // Verify getHealth
  const health: HealthResponse = await getHealth();
  console.log('Health status:', health.status);

  // Verify getCategories
  const categories: CategoriesResponse = await getCategories();
  console.log('Categories count:', categories.categories.length);

  // Verify predictImage
  const mockFile = new File([''], 'test.png', { type: 'image/png' });
  const prediction: PredictionResponse = await predictImage({
    category: 'bottle',
    file: mockFile,
    calibration_method: 'global_pooled_p99',
    post_processing: 'none',
    include_heatmaps: true,
    include_masks: true,
  });
  console.log('Prediction ID:', prediction.prediction_id);

  // Verify predictBatch
  const batch: BatchPredictionResponse = await predictBatch({
    category: 'bottle',
    files: [mockFile],
    calibration_method: 'global_pooled_p99',
    post_processing: 'cc_min64',
    include_heatmaps: false,
    include_masks: false,
  });
  console.log('Batch total:', batch.total);

  // Verify error handling
  try {
    await getHealth();
  } catch (error) {
    if (error instanceof ApiError) {
      console.log('Error type:', error.type);
      console.log('Error message:', error.getUserMessage());
      console.log('Is network error:', error.isNetworkError());
    }
  }
}

/**
 * Verify FormData construction for predictions.
 */
function verifyFormDataConstruction() {
  const mockFile = new File(['test'], 'test.png', { type: 'image/png' });

  // Single prediction FormData
  const singleFormData = new FormData();
  singleFormData.append('category', 'bottle');
  singleFormData.append('file', mockFile);
  singleFormData.append('calibration_method', 'global_pooled_p99');
  singleFormData.append('post_processing', 'none');
  singleFormData.append('include_heatmaps', 'true');
  singleFormData.append('include_masks', 'true');

  console.log('Single FormData entries:', Array.from(singleFormData.entries()).length);

  // Batch prediction FormData
  const batchFormData = new FormData();
  batchFormData.append('category', 'bottle');
  batchFormData.append('files', mockFile);
  batchFormData.append('files', mockFile);
  batchFormData.append('calibration_method', 'img_bal_p99_cov95');
  batchFormData.append('include_heatmaps', 'false');

  console.log('Batch FormData entries:', Array.from(batchFormData.entries()).length);
}

// Export verification functions for manual testing
export { verifyApiSignatures, verifyFormDataConstruction };
