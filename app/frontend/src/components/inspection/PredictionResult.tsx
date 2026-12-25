/**
 * Prediction Result Component
 * Displays anomaly detection result with score, threshold, and decision
 * Phase 6 - Step 6.6: Single Image Inspection
 */

import { CheckCircle, XCircle, AlertTriangle, Clock, Cpu, Info } from 'lucide-react';
import { Badge } from '../common/Badge';
import type { PredictionResponse } from '../../types/api';

interface PredictionResultProps {
  /**
   * Prediction response from backend.
   */
  result: PredictionResponse;
}

/**
 * Display prediction result with anomaly score, decision, and metadata.
 *
 * Correctly interprets:
 * - `is_anomalous === true`: Anomalous (red)
 * - `is_anomalous === false`: Normal (green)
 * - `is_anomalous === null`: Uncalibrated (gray) - score available but no decision
 */
export function PredictionResult({ result }: PredictionResultProps) {
  /**
   * Get decision badge variant and icon.
   */
  const getDecisionDisplay = () => {
    if (result.is_anomalous === true) {
      return {
        variant: 'error' as const,
        icon: XCircle,
        label: 'Anomalous',
        description: 'Defect detected',
      };
    }
    if (result.is_anomalous === false) {
      return {
        variant: 'success' as const,
        icon: CheckCircle,
        label: 'Normal',
        description: 'No defect detected',
      };
    }
    return {
      variant: 'neutral' as const,
      icon: AlertTriangle,
      label: 'Uncalibrated',
      description: 'Score available, decision unavailable',
    };
  };

  const decision = getDecisionDisplay();
  const DecisionIcon = decision.icon;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Inspection Result</h3>
        <Badge variant={decision.variant} className="text-sm px-3 py-1">
          <DecisionIcon className="w-4 h-4 mr-1.5" />
          {decision.label}
        </Badge>
      </div>

      <div className="space-y-6">
        {/* Decision Explanation */}
        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-start gap-3">
            <DecisionIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
              result.is_anomalous === true
                ? 'text-red-600'
                : result.is_anomalous === false
                ? 'text-green-600'
                : 'text-gray-500'
            }`} />
            <div>
              <p className="text-sm font-medium text-gray-900 mb-1">
                {decision.description}
              </p>
              {result.is_anomalous === null && (
                <p className="text-xs text-gray-600">
                  The model produced an anomaly score, but calibration thresholds are not available 
                  for this category. A calibrated decision (Normal/Anomalous) cannot be provided.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Anomaly Score */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Anomaly Score</span>
            <span className="text-2xl font-bold text-gray-900">
              {result.anomaly_score.toFixed(4)}
            </span>
          </div>

          {/* Score Visualization Bar */}
          {result.image_threshold !== null && (
            <div className="relative mt-3">
              {/* Background bar */}
              <div className="h-3 bg-gradient-to-r from-green-100 via-yellow-100 to-red-100 rounded-full overflow-hidden">
                {/* Score indicator */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-gray-900"
                  style={{
                    left: `${Math.min(100, Math.max(0, (result.anomaly_score / (result.image_threshold * 2)) * 100))}%`,
                  }}
                />
                {/* Threshold indicator */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-blue-600"
                  style={{
                    left: `${Math.min(100, Math.max(0, (result.image_threshold / (result.image_threshold * 2)) * 100))}%`,
                  }}
                />
              </div>
              <div className="flex justify-between mt-1 text-xs text-gray-500">
                <span>0.0</span>
                {result.image_threshold !== null && (
                  <span className="text-blue-600 font-medium">
                    Threshold: {result.image_threshold.toFixed(4)}
                  </span>
                )}
                <span>Max</span>
              </div>
            </div>
          )}
        </div>

        {/* Thresholds */}
        <div className="grid grid-cols-2 gap-4">
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-600 mb-1">Image Threshold</p>
            <p className="text-lg font-semibold text-gray-900">
              {result.image_threshold !== null ? result.image_threshold.toFixed(4) : 'N/A'}
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-600 mb-1">Pixel Threshold</p>
            <p className="text-lg font-semibold text-gray-900">
              {result.pixel_threshold !== null ? result.pixel_threshold.toFixed(4) : 'N/A'}
            </p>
          </div>
        </div>

        {/* Calibration Status */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-blue-800">
              <p className="font-medium mb-1">
                Calibration: {result.calibration_status === 'calibrated' ? 'Available' : 'Unavailable'}
              </p>
              <p>Method: {result.calibration_method.replace(/_/g, ' ')}</p>
              <p>Post-processing: {result.post_processing === 'none' ? 'None' : result.post_processing.replace(/_/g, ' ')}</p>
            </div>
          </div>
        </div>

        {/* Segmentation Statistics */}
        {(result.anomalous_pixel_pct !== null || result.connected_components !== null) && (
          <div className="grid grid-cols-2 gap-4">
            {result.anomalous_pixel_pct !== null && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600 mb-1">Anomalous Pixels</p>
                <p className="text-lg font-semibold text-gray-900">
                  {result.anomalous_pixel_pct.toFixed(2)}%
                </p>
              </div>
            )}
            {result.connected_components !== null && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600 mb-1">Connected Components</p>
                <p className="text-lg font-semibold text-gray-900">
                  {result.connected_components}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Metadata */}
        <div className="pt-4 border-t border-gray-200">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-xs text-gray-600">Processing Time</p>
                <p className="font-medium text-gray-900">{result.inference_ms.toFixed(0)} ms</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-xs text-gray-600">Device</p>
                <p className="font-medium text-gray-900 uppercase">{result.device}</p>
              </div>
            </div>
          </div>

          {/* Category and Image Dimensions */}
          <div className="mt-4 pt-4 border-t border-gray-200 text-xs text-gray-600 space-y-1">
            <p>Category: <span className="font-medium text-gray-900">{result.category}</span></p>
            <p>Image: <span className="font-medium text-gray-900">{result.image_width} × {result.image_height}</span></p>
            <p>Patch Grid: <span className="font-medium text-gray-900">{result.patch_grid_width} × {result.patch_grid_height}</span></p>
            <p>Prediction ID: <span className="font-mono text-gray-900">{result.prediction_id}</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}
