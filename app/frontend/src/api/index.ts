/**
 * Central API module exports.
 * Provides a clean interface for all backend API endpoints.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 *
 * @example
 * ```typescript
 * import { getHealth, getCategories, predictImage, predictBatch } from '@/api';
 *
 * const health = await getHealth();
 * const categories = await getCategories();
 * const result = await predictImage({ category: 'bottle', file: imageFile });
 * const batch = await predictBatch({ category: 'bottle', files: [file1, file2] });
 * ```
 */

// API service functions
export { getHealth } from './health';
export { getCategories } from './categories';
export { predictImage, predictBatch } from './predictions';

// Axios client (for advanced usage)
export { apiClient } from './client';

// Re-export types for convenience
export type {
  HealthResponse,
  CategoriesResponse,
  CategoryItem,
  PredictionResponse,
  BatchPredictionResponse,
  BatchPredictionItem,
  PredictImageParams,
  PredictBatchParams,
  ErrorResponse,
  CalibrationMethod,
  PostProcessingMethod,
  CategoryType,
  CalibrationStatus,
  HeatmapPayload,
  MaskPayload,
  ModelInfoPublic,
} from '../types/api';

// Re-export error handling
export { ApiError, handleApiError } from '../utils/apiError';
