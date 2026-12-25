/**
 * Central type definitions export.
 * Phase 6 - Step 6.3: API Client Implementation
 */

export type {
  // Enums and literals
  CalibrationMethod,
  PostProcessingMethod,
  CategoryType,
  CalibrationStatus,
  BatchItemStatus,
  HealthStatus,
  // Error response
  ErrorResponse,
  // Health endpoint
  HealthResponse,
  // Categories endpoint
  CategoryItem,
  CategoriesResponse,
  // Prediction payloads
  HeatmapPayload,
  MaskPayload,
  ModelInfoPublic,
  // Prediction response
  PredictionResponse,
  // Batch prediction
  BatchPredictionItem,
  BatchPredictionResponse,
  // Request parameters
  PredictImageParams,
  PredictBatchParams,
} from './api';
