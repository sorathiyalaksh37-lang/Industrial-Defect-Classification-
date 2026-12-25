/**
 * Categories API endpoint.
 * GET /categories - Lists all supported MVTec AD categories and configuration options.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 */

import type { CategoriesResponse } from '../types/api';
import { handleApiError } from '../utils/apiError';
import { apiClient } from './client';

/**
 * Fetch all supported categories and configuration options.
 *
 * Returns:
 * - 15 MVTec AD categories (10 objects + 5 textures)
 * - Supported calibration methods
 * - Supported post-processing methods
 * - Memory bank and calibration availability per category
 *
 * @returns Promise resolving to CategoriesResponse
 * @throws ApiError with structured error information
 *
 * @example
 * ```typescript
 * const data = await getCategories();
 * console.log('Categories:', data.categories.map(c => c.name));
 * console.log('Calibration methods:', data.supported_calibration_methods);
 * console.log('Post-processing:', data.supported_post_processing_methods);
 * ```
 */
export async function getCategories(): Promise<CategoriesResponse> {
  try {
    const response = await apiClient.get<CategoriesResponse>('/categories');
    return response.data;
  } catch (error) {
    throw handleApiError(error);
  }
}
