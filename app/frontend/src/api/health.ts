/**
 * Health check API endpoint.
 * GET /health - Returns backend service status and system information.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 */

import type { HealthResponse } from '../types/api';
import { handleApiError } from '../utils/apiError';
import { apiClient } from './client';

/**
 * Check backend health and system status.
 *
 * Returns service status without loading the model backbone or memory banks.
 *
 * @returns Promise resolving to HealthResponse
 * @throws ApiError with structured error information
 *
 * @example
 * ```typescript
 * const health = await getHealth();
 * console.log('Backend status:', health.status);
 * console.log('Device:', health.device);
 * console.log('Backbone loaded:', health.backbone_loaded);
 * ```
 */
export async function getHealth(): Promise<HealthResponse> {
  try {
    const response = await apiClient.get<HealthResponse>('/health');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}
