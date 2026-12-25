/**
 * Batch Progress Tracker Component
 * Real-time progress display for batch processing
 * Phase 6 - Step 6.7: Batch Processing
 */

import { Loader2, CheckCircle, XCircle, Clock } from 'lucide-react';

interface BatchProgressTrackerProps {
  /**
   * Total number of images in batch.
   */
  total: number;

  /**
   * Number of images processed so far.
   */
  processed: number;

  /**
   * Number of successful predictions.
   */
  succeeded: number;

  /**
   * Number of failed predictions.
   */
  failed: number;

  /**
   * Whether batch processing is active.
   */
  isProcessing: boolean;
}

/**
 * Display real-time progress during batch processing.
 */
export function BatchProgressTracker({
  total,
  processed,
  succeeded,
  failed,
  isProcessing,
}: BatchProgressTrackerProps) {
  const progressPercent = total > 0 ? (processed / total) * 100 : 0;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          {isProcessing ? 'Processing Batch...' : 'Batch Complete'}
        </h3>
        {isProcessing && <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />}
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
          <span>Progress</span>
          <span className="font-medium">
            {processed} / {total} images
          </span>
        </div>
        <div className="relative w-full h-3 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="absolute top-0 left-0 h-full bg-blue-600 transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="text-right text-xs text-gray-500 mt-1">
          {progressPercent.toFixed(1)}%
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-4">
        {/* Total */}
        <div className="p-3 bg-gray-50 rounded-lg text-center">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <Clock className="w-4 h-4 text-gray-500" />
            <span className="text-xs font-medium text-gray-600 uppercase">Total</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{total}</p>
        </div>

        {/* Succeeded */}
        <div className="p-3 bg-green-50 rounded-lg text-center">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span className="text-xs font-medium text-green-700 uppercase">Success</span>
          </div>
          <p className="text-2xl font-bold text-green-700">{succeeded}</p>
        </div>

        {/* Failed */}
        <div className="p-3 bg-red-50 rounded-lg text-center">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <XCircle className="w-4 h-4 text-red-600" />
            <span className="text-xs font-medium text-red-700 uppercase">Failed</span>
          </div>
          <p className="text-2xl font-bold text-red-700">{failed}</p>
        </div>
      </div>

      {/* Status Message */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          {isProcessing
            ? 'Processing images sequentially. Please wait...'
            : processed === succeeded
            ? '✓ All images processed successfully!'
            : failed > 0
            ? `✓ Processing complete. ${failed} image${failed > 1 ? 's' : ''} failed validation.`
            : '✓ Batch processing complete.'}
        </p>
      </div>
    </div>
  );
}
