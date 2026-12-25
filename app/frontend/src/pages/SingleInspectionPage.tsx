/**
 * Single Inspection Page
 * Upload one product image for AI-powered defect detection
 * Phase 6 - Step 6.6: Single Image Inspection Implementation
 */

import { useState } from 'react';
import { Search, Play, RotateCcw, AlertCircle } from 'lucide-react';
import { ImageUpload } from '../components/inspection/ImageUpload';
import { InspectionConfig } from '../components/inspection/InspectionConfig';
import { PredictionResult } from '../components/inspection/PredictionResult';
import { AnomalyVisualization } from '../components/inspection/AnomalyVisualization';
import { Spinner } from '../components/common/Spinner';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { useCategories } from '../hooks/useCategories';
import { predictImage } from '../api';
import type { PredictionResponse, CalibrationMethod, PostProcessingMethod } from '../types/api';
import { ApiError } from '../utils/apiError';
import { addSingleHistoryEntry } from '../utils/historyStorage';

export function SingleInspectionPage() {
  // Categories data
  const { categories, loading: loadingCategories, error: categoriesError, refetch: refetchCategories } = useCategories();

  // Form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<string>('');
  const [calibrationMethod, setCalibrationMethod] = useState<CalibrationMethod>('robust_med_2mad');
  const [postProcessing, setPostProcessing] = useState<PostProcessingMethod>('cc_min64');
  const [includeHeatmaps, setIncludeHeatmaps] = useState(true);
  const [includeMasks, setIncludeMasks] = useState(true);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');

  // Result state
  const [predictionResult, setPredictionResult] = useState<PredictionResponse | null>(null);
  const [resultImage, setResultImage] = useState<File | null>(null);

  /**
   * Validate form before submission.
   */
  const validateForm = (): string | null => {
    if (!selectedFile) {
      return 'Please select an image file';
    }
    if (!category) {
      return 'Please select a product category';
    }
    return null;
  };

  /**
   * Handle inspection submission.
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

    if (!selectedFile) return; // Type guard

    setIsSubmitting(true);

    try {
      const result = await predictImage({
        category,
        file: selectedFile,
        calibration_method: calibrationMethod,
        post_processing: postProcessing,
        include_heatmaps: includeHeatmaps,
        include_masks: includeMasks,
      });

      // Store result and the image file for visualization
      setPredictionResult(result);
      setResultImage(selectedFile);
      addSingleHistoryEntry(selectedFile.name, result);

      // Scroll to results
      setTimeout(() => {
        document.getElementById('inspection-results')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmissionError(error.getUserMessage());

        // If invalid image error, also show in upload component
        if (error.isInvalidImage()) {
          setUploadError('Invalid image file. Please select a valid product image.');
        }
      } else {
        setSubmissionError('An unexpected error occurred. Please try again.');
      }
      console.error('Prediction error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Reset inspection form and results.
   */
  const handleReset = () => {
    setSelectedFile(null);
    setCategory('');
    setCalibrationMethod('robust_med_2mad');
    setPostProcessing('cc_min64');
    setIncludeHeatmaps(true);
    setIncludeMasks(true);
    setSubmissionError('');
    setUploadError('');
    setPredictionResult(null);
    setResultImage(null);
  };

  /**
   * Handle file selection with validation.
   */
  const handleFileSelect = (file: File | null) => {
    setSelectedFile(file);
    setUploadError('');
    setSubmissionError('');
    // Clear previous results when new file is selected
    setPredictionResult(null);
    setResultImage(null);
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <Search className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">Single Inspection</h1>
          </div>
          {predictionResult && (
            <button
              onClick={handleReset}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" />
              New Inspection
            </button>
          )}
        </div>
        <p className="text-gray-600">
          Upload one product image for AI-powered defect detection and localization.
        </p>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Upload & Configuration */}
        <div className="lg:col-span-1 space-y-6">
          {/* Image Upload */}
          <ImageUpload
            selectedFile={selectedFile}
            onFileSelect={handleFileSelect}
            disabled={isSubmitting}
            error={uploadError}
          />

          {/* Configuration */}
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

          {/* Categories Error */}
          {categoriesError && !loadingCategories && (
            <ErrorMessage error={categoriesError} onRetry={refetchCategories} />
          )}

          {/* Inspect Button */}
          <button
            onClick={handleInspect}
            disabled={isSubmitting || !selectedFile || !category || loadingCategories}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
          >
            {isSubmitting ? (
              <>
                <Spinner size="sm" />
                Processing...
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Run Inspection
              </>
            )}
          </button>

          {/* Submission Error */}
          {submissionError && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900 mb-1">Inspection Failed</p>
                <p className="text-sm text-red-800">{submissionError}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Results & Visualization */}
        <div className="lg:col-span-2 space-y-6" id="inspection-results">
          {predictionResult && resultImage ? (
            <>
              {/* Prediction Result */}
              <PredictionResult result={predictionResult} />

              {/* Anomaly Visualization */}
              <AnomalyVisualization result={predictionResult} originalImage={resultImage} />
            </>
          ) : (
            /* Placeholder */
            <div className="bg-white rounded-lg border border-gray-200 p-12">
              <div className="text-center">
                <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No Inspection Results Yet
                </h3>
                <p className="text-gray-500 max-w-md mx-auto">
                  Upload an image, select a category, and click "Run Inspection" to see 
                  anomaly detection results with heatmap visualizations.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
