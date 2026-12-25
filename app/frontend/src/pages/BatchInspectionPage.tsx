/**
 * Batch Inspection Page
 * Inspect multiple product images in one operation
 * Phase 6 - Step 6.7: Batch Processing Implementation
 */

import { useState } from 'react';
import { Layers, Play, RotateCcw, AlertCircle, Settings, X } from 'lucide-react';
import { BatchImageUpload } from '../components/batch/BatchImageUpload';
import { BatchProgressTracker } from '../components/batch/BatchProgressTracker';
import { BatchResultsTable } from '../components/batch/BatchResultsTable';
import { InspectionConfig } from '../components/inspection/InspectionConfig';
import { PredictionResult } from '../components/inspection/PredictionResult';
import { Spinner } from '../components/common/Spinner';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { useCategories } from '../hooks/useCategories';
import { predictBatch } from '../api';
import type {
  BatchPredictionItem,
  BatchPredictionResponse,
  CalibrationMethod,
  PostProcessingMethod,
} from '../types/api';
import { ApiError } from '../utils/apiError';
import { API_CONFIG } from '../config/constants';
import { addBatchHistoryEntries } from '../utils/historyStorage';

export function BatchInspectionPage() {
  // Categories data
  const { categories, loading: loadingCategories, error: categoriesError, refetch: refetchCategories } = useCategories();

  // Form state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [category, setCategory] = useState<string>('');
  const [calibrationMethod, setCalibrationMethod] = useState<CalibrationMethod>('robust_med_2mad');
  const [postProcessing, setPostProcessing] = useState<PostProcessingMethod>('cc_min64');
  const [includeHeatmaps, setIncludeHeatmaps] = useState(false); // Default false for batch to reduce response size
  const [includeMasks, setIncludeMasks] = useState(false);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');

  // Results state
  const [batchResult, setBatchResult] = useState<BatchPredictionResponse | null>(null);
  const [selectedItem, setSelectedItem] = useState<BatchPredictionItem | null>(null);

  // Configuration panel visibility
  const [showConfig, setShowConfig] = useState(true);

  /**
   * Validate form before submission.
   */
  const validateForm = (): string | null => {
    if (selectedFiles.length === 0) {
      return 'Please select at least one image file';
    }
    if (selectedFiles.length > API_CONFIG.maxBatchSize) {
      return `Batch size cannot exceed ${API_CONFIG.maxBatchSize} images`;
    }
    if (!category) {
      return 'Please select a product category';
    }
    return null;
  };

  /**
   * Handle batch inspection submission.
   */
  const handleInspect = async () => {
    // Clear previous errors and results
    setSubmissionError('');
    setUploadError('');

    // Validate form
    const validationError = validateForm();
    if (validationError) {
      setSubmissionError(validationError);
      return;
    }

    if (selectedFiles.length === 0) return; // Type guard

    setIsSubmitting(true);

    try {
      const result = await predictBatch({
        category,
        files: selectedFiles,
        calibration_method: calibrationMethod,
        post_processing: postProcessing,
        include_heatmaps: includeHeatmaps,
        include_masks: includeMasks,
      });

      // Store result
      setBatchResult(result);
      addBatchHistoryEntries(category, result);

      // Scroll to results
      setTimeout(() => {
        document.getElementById('batch-results')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmissionError(error.getUserMessage());
      } else {
        setSubmissionError('An unexpected error occurred. Please try again.');
      }
      console.error('Batch prediction error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Reset batch form and results.
   */
  const handleReset = () => {
    setSelectedFiles([]);
    setCategory('');
    setCalibrationMethod('robust_med_2mad');
    setPostProcessing('cc_min64');
    setIncludeHeatmaps(false);
    setIncludeMasks(false);
    setSubmissionError('');
    setUploadError('');
    setBatchResult(null);
    setShowConfig(true);
  };

  /**
   * Handle file selection with batch size validation.
   */
  const handleFilesChange = (files: File[]) => {
    if (files.length > API_CONFIG.maxBatchSize) {
      setUploadError(`Maximum batch size is ${API_CONFIG.maxBatchSize} images. Please remove ${files.length - API_CONFIG.maxBatchSize} file(s).`);
    } else {
      setUploadError('');
      setSubmissionError('');
    }
    setSelectedFiles(files);
    // Clear previous results when files change
    setBatchResult(null);
  };

  /**
   * Export results to CSV.
   */
  const handleExportCSV = () => {
    if (!batchResult) return;

    const headers = ['Filename', 'Status', 'Decision', 'Anomaly Score', 'Threshold', 'Processing Time (ms)', 'Error'];
    const rows = batchResult.results.map((item) => [
      item.filename,
      item.status,
      item.prediction?.is_anomalous === true
        ? 'Anomalous'
        : item.prediction?.is_anomalous === false
        ? 'Normal'
        : item.prediction?.is_anomalous === null
        ? 'Uncalibrated'
        : 'N/A',
      item.prediction?.anomaly_score?.toFixed(4) || 'N/A',
      item.prediction?.image_threshold?.toFixed(4) || 'N/A',
      item.prediction?.inference_ms?.toFixed(0) || 'N/A',
      item.error?.message || '',
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batch_inspection_${category}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Export results to JSON.
   */
  const handleExportJSON = () => {
    if (!batchResult) return;

    const json = JSON.stringify(batchResult, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batch_inspection_${category}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <Layers className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">Batch Inspection</h1>
          </div>
          {batchResult && (
            <button
              onClick={handleReset}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" />
              New Batch
            </button>
          )}
        </div>
        <p className="text-gray-600">
          Upload and inspect multiple product images (up to {API_CONFIG.maxBatchSize}) in one operation.
        </p>
      </div>

      {/* Main Content */}
      <div className="space-y-6">
        {/* Upload Section */}
        <BatchImageUpload
          selectedFiles={selectedFiles}
          onFilesChange={handleFilesChange}
          disabled={isSubmitting}
          error={uploadError}
        />

        {/* Configuration Section (Collapsible) */}
        {selectedFiles.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-gray-700" />
                <h3 className="text-lg font-semibold text-gray-900">Batch Configuration</h3>
              </div>
              <span className="text-sm text-gray-500">
                {showConfig ? 'Hide' : 'Show'}
              </span>
            </button>
            {showConfig && (
              <div className="p-4 pt-0">
                <InspectionConfig
                  category={category}
                  onCategoryChange={setCategory}
                  calibrationMethod={calibrationMethod}
                  onCalibrationMethodChange={setCalibrationMethod}
                  postProcessing={postProcessing}
                  onPostProcessingChange={setPostProcessing}
                  includeHeatmaps={includeHeatmaps}
                  onIncludeHeatmapsChange={setIncludeHeatmaps}
                  includeMasks={includeMasks}
                  onIncludeMasksChange={setIncludeMasks}
                  categoriesData={categories}
                  loadingCategories={loadingCategories}
                  disabled={isSubmitting}
                />
              </div>
            )}
          </div>
        )}

        {/* Categories Error */}
        {categoriesError && !loadingCategories && (
          <ErrorMessage error={categoriesError} onRetry={refetchCategories} />
        )}

        {/* Process Button */}
        {selectedFiles.length > 0 && (
          <button
            onClick={handleInspect}
            disabled={isSubmitting || selectedFiles.length === 0 || !category || loadingCategories || selectedFiles.length > API_CONFIG.maxBatchSize}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
          >
            {isSubmitting ? (
              <>
                <Spinner size="sm" />
                Processing {selectedFiles.length} images...
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Process Batch ({selectedFiles.length} images)
              </>
            )}
          </button>
        )}

        {/* Submission Error */}
        {submissionError && (
          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-900 mb-1">Batch Processing Failed</p>
              <p className="text-sm text-red-800">{submissionError}</p>
            </div>
          </div>
        )}

        {/* Progress Tracker */}
        {isSubmitting && selectedFiles.length > 0 && (
          <BatchProgressTracker
            total={selectedFiles.length}
            processed={0}
            succeeded={0}
            failed={0}
            isProcessing={true}
          />
        )}

        {/* Results Section */}
        {batchResult && (
          <div id="batch-results" className="space-y-6">
            {/* Progress Summary */}
            <BatchProgressTracker
              total={batchResult.total}
              processed={batchResult.total}
              succeeded={batchResult.succeeded}
              failed={batchResult.failed}
              isProcessing={false}
            />

            {/* Results Table */}
            <BatchResultsTable
              results={batchResult.results}
              onViewDetails={(item) => setSelectedItem(item)}
              onExportCSV={handleExportCSV}
              onExportJSON={handleExportJSON}
            />

            {/* Item Detail Modal */}
            {selectedItem && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {selectedItem.filename}
                      </h3>
                      <p className="text-xs text-gray-500">Batch inspection item details</p>
                    </div>
                    <button
                      onClick={() => setSelectedItem(null)}
                      className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                      aria-label="Close details"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  {selectedItem.prediction ? (
                    <PredictionResult result={selectedItem.prediction} />
                  ) : (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                      <p className="font-semibold mb-1">{selectedItem.error?.error_code || 'ERROR'}</p>
                      <p>{selectedItem.error?.message || 'Prediction failed for this image.'}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Empty State */}
        {selectedFiles.length === 0 && !batchResult && (
          <div className="bg-white rounded-lg border border-gray-200 p-12">
            <div className="text-center">
              <Layers className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Images Selected
              </h3>
              <p className="text-gray-500 max-w-md mx-auto">
                Upload multiple images (up to {API_CONFIG.maxBatchSize}) to process them in a single batch. 
                All images will be inspected using the same category and configuration.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
