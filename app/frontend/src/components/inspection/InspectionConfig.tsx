/**
 * Inspection Configuration Component
 * Category, calibration method, post-processing, and visualization options
 * Phase 6 - Step 6.6: Single Image Inspection
 */

import { Settings, Info } from 'lucide-react';
import type { CategoriesResponse, CalibrationMethod, PostProcessingMethod } from '../../types/api';

interface InspectionConfigProps {
  /**
   * Selected category name.
   */
  category: string;

  /**
   * Callback when category changes.
   */
  onCategoryChange: (category: string) => void;

  /**
   * Selected calibration method.
   */
  calibrationMethod: CalibrationMethod;

  /**
   * Callback when calibration method changes.
   */
  onCalibrationMethodChange: (method: CalibrationMethod) => void;

  /**
   * Selected post-processing method.
   */
  postProcessing: PostProcessingMethod;

  /**
   * Callback when post-processing changes.
   */
  onPostProcessingChange: (method: PostProcessingMethod) => void;

  /**
   * Include heatmaps in response.
   */
  includeHeatmaps: boolean;

  /**
   * Callback when heatmap toggle changes.
   */
  onIncludeHeatmapsChange: (include: boolean) => void;

  /**
   * Include masks in response.
   */
  includeMasks: boolean;

  /**
   * Callback when mask toggle changes.
   */
  onIncludeMasksChange: (include: boolean) => void;

  /**
   * Categories data from API.
   */
  categoriesData: CategoriesResponse | null;

  /**
   * Loading categories.
   */
  loadingCategories: boolean;

  /**
   * Disable all controls during submission.
   */
  disabled?: boolean;
}

/**
 * Human-readable labels for calibration methods.
 */
const CALIBRATION_LABELS: Record<CalibrationMethod, { label: string; description: string }> = {
  global_pooled_p99: {
    label: 'Global Pooled (P99)',
    description: 'Uses 99th percentile of pooled validation scores',
  },
  img_bal_p99_cov95: {
    label: 'Image Balanced (P99, 95% Coverage)',
    description: 'Balances per-image P99 scores with 95% coverage',
  },
  robust_med_2mad: {
    label: 'Robust Median (2×MAD)',
    description: 'Uses median + 2× median absolute deviation',
  },
};

/**
 * Human-readable labels for post-processing methods.
 */
const POST_PROCESSING_LABELS: Record<PostProcessingMethod, { label: string; description: string }> = {
  none: {
    label: 'None',
    description: 'No post-processing applied',
  },
  cc_min64: {
    label: 'Connected Components (min 64 pixels)',
    description: 'Removes noise by filtering small connected components',
  },
};

/**
 * Inspection configuration panel.
 *
 * Fetches categories dynamically and provides controls for:
 * - Product category selection
 * - Calibration method
 * - Post-processing options
 * - Visualization toggles (heatmaps, masks)
 */
export function InspectionConfig({
  category,
  onCategoryChange,
  calibrationMethod,
  onCalibrationMethodChange,
  postProcessing,
  onPostProcessingChange,
  includeHeatmaps,
  onIncludeHeatmapsChange,
  includeMasks,
  onIncludeMasksChange,
  categoriesData,
  loadingCategories,
  disabled = false,
}: InspectionConfigProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {/* Header */}
      <div className="flex items-center gap-2 mb-6">
        <Settings className="w-5 h-5 text-gray-700" />
        <h3 className="text-lg font-semibold text-gray-900">Inspection Configuration</h3>
      </div>

      <div className="space-y-6">
        {/* Category Selection */}
        <div>
          <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
            Product Category *
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            disabled={disabled || loadingCategories || !categoriesData}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
          >
            <option value="">
              {loadingCategories
                ? 'Loading categories...'
                : categoriesData
                ? 'Select a category'
                : 'Categories unavailable'}
            </option>
            {categoriesData?.categories.map((cat) => (
              <option key={cat.name} value={cat.name}>
                {cat.name} ({cat.category_type})
                {!cat.memory_bank_available && ' - No memory bank'}
                {!cat.calibration_available && ' - Uncalibrated'}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">
            Select the MVTec AD category that matches your product
          </p>
        </div>

        {/* Calibration Method */}
        <div>
          <label htmlFor="calibration" className="block text-sm font-medium text-gray-700 mb-2">
            Calibration Method
          </label>
          <select
            id="calibration"
            value={calibrationMethod}
            onChange={(e) => onCalibrationMethodChange(e.target.value as CalibrationMethod)}
            disabled={disabled}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
          >
            {Object.entries(CALIBRATION_LABELS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
            <div className="flex gap-1.5">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{CALIBRATION_LABELS[calibrationMethod].description}</span>
            </div>
          </div>
        </div>

        {/* Post-Processing */}
        <div>
          <label htmlFor="postprocessing" className="block text-sm font-medium text-gray-700 mb-2">
            Post-Processing
          </label>
          <select
            id="postprocessing"
            value={postProcessing}
            onChange={(e) => onPostProcessingChange(e.target.value as PostProcessingMethod)}
            disabled={disabled}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
          >
            {Object.entries(POST_PROCESSING_LABELS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
            <div className="flex gap-1.5">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{POST_PROCESSING_LABELS[postProcessing].description}</span>
            </div>
          </div>
        </div>

        {/* Visualization Options */}
        <div>
          <p className="block text-sm font-medium text-gray-700 mb-3">Visualization Options</p>
          <div className="space-y-3">
            {/* Include Heatmaps */}
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeHeatmaps}
                onChange={(e) => onIncludeHeatmapsChange(e.target.checked)}
                disabled={disabled}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed"
              />
              <div>
                <span className="text-sm font-medium text-gray-900">Include Heatmaps</span>
                <p className="text-xs text-gray-500">
                  Generate anomaly heatmap overlays (raw and post-processed)
                </p>
              </div>
            </label>

            {/* Include Masks */}
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMasks}
                onChange={(e) => onIncludeMasksChange(e.target.checked)}
                disabled={disabled}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed"
              />
              <div>
                <span className="text-sm font-medium text-gray-900">Include Masks</span>
                <p className="text-xs text-gray-500">
                  Generate binary segmentation masks (raw and post-processed)
                </p>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
