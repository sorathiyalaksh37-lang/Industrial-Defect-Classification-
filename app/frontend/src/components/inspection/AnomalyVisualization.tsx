/**
 * Anomaly Visualization Component
 * Displays original image, heatmap overlays, and segmentation masks
 * Phase 6 - Step 6.6: Single Image Inspection
 */

import { useState } from 'react';
import { Image as ImageIcon, Eye, AlertCircle } from 'lucide-react';
import type { PredictionResponse } from '../../types/api';

interface AnomalyVisualizationProps {
  /**
   * Prediction response with visualization data.
   */
  result: PredictionResponse;

  /**
   * Original uploaded image file for display.
   */
  originalImage: File;
}

type VisualizationMode = 'heatmap' | 'postProcessedHeatmap' | 'mask' | 'postProcessedMask';

/**
 * Display anomaly visualizations with tabs for different views.
 *
 * Shows:
 * - Original uploaded image
 * - Raw anomaly heatmap (if available)
 * - Post-processed heatmap (if available)
 * - Binary segmentation mask (if available)
 * - Post-processed mask (if available)
 *
 * Base64 PNG images from backend are decoded and displayed.
 */
export function AnomalyVisualization({ result, originalImage }: AnomalyVisualizationProps) {
  const [activeMode, setActiveMode] = useState<VisualizationMode | 'original'>('original');
  const [originalImageUrl] = useState<string>(() =>
    URL.createObjectURL(originalImage)
  );

  /**
   * Get available visualization modes based on response.
   */
  const availableModes: Array<{
    mode: VisualizationMode | 'original';
    label: string;
    available: boolean;
  }> = [
    { mode: 'original', label: 'Original', available: true },
    { mode: 'heatmap', label: 'Heatmap', available: result.heatmap !== null },
    {
      mode: 'postProcessedHeatmap',
      label: 'Heatmap (Post-Processed)',
      available: result.post_processed_heatmap !== null,
    },
    { mode: 'mask', label: 'Binary Mask', available: result.binary_mask !== null },
    {
      mode: 'postProcessedMask',
      label: 'Mask (Post-Processed)',
      available: result.post_processed_mask !== null,
    },
  ];

  /**
   * Get image source for current mode.
   */
  const getImageSource = (): string | null => {
    switch (activeMode) {
      case 'original':
        return originalImageUrl;
      case 'heatmap':
        return result.heatmap ? `data:${result.heatmap.mime_type};base64,${result.heatmap.data_base64}` : null;
      case 'postProcessedHeatmap':
        return result.post_processed_heatmap
          ? `data:${result.post_processed_heatmap.mime_type};base64,${result.post_processed_heatmap.data_base64}`
          : null;
      case 'mask':
        return result.binary_mask ? `data:${result.binary_mask.mime_type};base64,${result.binary_mask.data_base64}` : null;
      case 'postProcessedMask':
        return result.post_processed_mask
          ? `data:${result.post_processed_mask.mime_type};base64,${result.post_processed_mask.data_base64}`
          : null;
      default:
        return null;
    }
  };

  /**
   * Get metadata for current mode.
   */
  const getMetadata = (): string | null => {
    switch (activeMode) {
      case 'heatmap':
        if (result.heatmap) {
          return `Score range: ${result.heatmap.score_min.toFixed(4)} - ${result.heatmap.score_max.toFixed(4)} | Colormap: ${result.heatmap.colormap}`;
        }
        return null;
      case 'postProcessedHeatmap':
        if (result.post_processed_heatmap) {
          return `Score range: ${result.post_processed_heatmap.score_min.toFixed(4)} - ${result.post_processed_heatmap.score_max.toFixed(4)} | Colormap: ${result.post_processed_heatmap.colormap}`;
        }
        return null;
      case 'mask':
      case 'postProcessedMask':
        return 'Binary segmentation (white = anomalous, black = normal)';
      default:
        return null;
    }
  };

  const imageSource = getImageSource();
  const metadata = getMetadata();

  // Cleanup URL on unmount
  if (originalImageUrl && activeMode !== 'original') {
    // Keep URL alive for switching back
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {/* Header */}
      <div className="flex items-center gap-2 mb-6">
        <Eye className="w-5 h-5 text-gray-700" />
        <h3 className="text-lg font-semibold text-gray-900">Visualization</h3>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {availableModes.map(({ mode, label, available }) => (
          <button
            key={mode}
            onClick={() => available && setActiveMode(mode)}
            disabled={!available}
            className={`
              px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${
                activeMode === mode
                  ? 'bg-blue-600 text-white'
                  : available
                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  : 'bg-gray-50 text-gray-400 cursor-not-allowed'
              }
            `}
          >
            {label}
            {!available && ' (N/A)'}
          </button>
        ))}
      </div>

      {/* Image Display */}
      {imageSource ? (
        <div className="space-y-4">
          <div className="relative bg-gray-50 rounded-lg border border-gray-200 p-4 flex items-center justify-center min-h-[400px]">
            <img
              src={imageSource}
              alt={`Anomaly visualization - ${activeMode}`}
              className="max-w-full max-h-[600px] object-contain rounded"
            />
          </div>

          {/* Metadata */}
          {metadata && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-blue-800">{metadata}</p>
              </div>
            </div>
          )}

          {/* Image Dimensions */}
          <div className="text-xs text-gray-600 text-center">
            {activeMode === 'original' ? (
              <p>Original image: {result.image_width} × {result.image_height} pixels</p>
            ) : activeMode === 'heatmap' && result.heatmap ? (
              <p>Heatmap: {result.heatmap.width} × {result.heatmap.height} pixels</p>
            ) : activeMode === 'postProcessedHeatmap' && result.post_processed_heatmap ? (
              <p>Heatmap: {result.post_processed_heatmap.width} × {result.post_processed_heatmap.height} pixels</p>
            ) : activeMode === 'mask' && result.binary_mask ? (
              <p>Mask: {result.binary_mask.width} × {result.binary_mask.height} pixels</p>
            ) : activeMode === 'postProcessedMask' && result.post_processed_mask ? (
              <p>Mask: {result.post_processed_mask.width} × {result.post_processed_mask.height} pixels</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="bg-gray-50 rounded-lg border border-gray-200 p-8 flex flex-col items-center justify-center min-h-[400px]">
          <ImageIcon className="w-16 h-16 text-gray-300 mb-4" />
          <p className="text-gray-500 text-sm">Visualization not available</p>
        </div>
      )}

      {/* Info Box */}
      <div className="mt-6 p-3 bg-gray-50 border border-gray-200 rounded-lg">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-gray-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700">
            <p className="font-medium mb-1">About Visualizations</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>Heatmaps show pixel-level anomaly scores (warmer colors = higher scores)</li>
              <li>Binary masks show thresholded predictions (white = anomalous regions)</li>
              <li>Post-processed versions apply noise reduction filters</li>
              <li>All visualizations are model-generated predictions, not ground truth</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
