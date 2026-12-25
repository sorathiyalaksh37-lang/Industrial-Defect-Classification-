/**
 * Batch Image Upload Component
 * Multi-file drag-and-drop and file picker for batch processing
 * Phase 6 - Step 6.7: Batch Processing
 */

import { useState, useRef } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { Upload, X, Image as ImageIcon, AlertCircle, FileImage } from 'lucide-react';
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE_BYTES, API_CONFIG } from '../../config/constants';

interface BatchImageUploadProps {
  /**
   * Selected image files (controlled component).
   */
  selectedFiles: File[];

  /**
   * Callback when files are selected or changed.
   */
  onFilesChange: (files: File[]) => void;

  /**
   * Disable upload during submission.
   */
  disabled?: boolean;

  /**
   * Validation error message.
   */
  error?: string;
}

/**
 * Multi-file upload component for batch processing.
 *
 * Features:
 * - Multi-file drag and drop
 * - File picker (multiple selection)
 * - File list with thumbnails
 * - Individual file removal
 * - Batch size validation
 * - Client-side validation (file type and size)
 */
export function BatchImageUpload({
  selectedFiles,
  onFilesChange,
  disabled = false,
  error,
}: BatchImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Validate a single file.
   */
  const validateFile = (file: File): string | null => {
    const fileName = file.name.toLowerCase();
    const hasValidExtension = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
      fileName.endsWith(ext)
    );

    if (!hasValidExtension) {
      return `${file.name}: Invalid file type`;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      const maxSizeMB = MAX_UPLOAD_SIZE_BYTES / (1024 * 1024);
      return `${file.name}: Exceeds ${maxSizeMB.toFixed(1)} MB limit`;
    }

    if (!file.type.startsWith('image/')) {
      return `${file.name}: Not a valid image`;
    }

    return null;
  };

  /**
   * Handle multiple file selection.
   */
  const handleFiles = (newFiles: File[]) => {
    // Validate batch size
    const totalFiles = selectedFiles.length + newFiles.length;
    if (totalFiles > API_CONFIG.maxBatchSize) {
      return; // Parent should display error via error prop
    }

    // Validate each file
    const validFiles: File[] = [];
    for (const file of newFiles) {
      const validationError = validateFile(file);
      if (!validationError) {
        // Check for duplicates by name
        if (!selectedFiles.some((f) => f.name === file.name)) {
          validFiles.push(file);
        }
      }
    }

    if (validFiles.length > 0) {
      const updatedFiles = [...selectedFiles, ...validFiles];
      onFilesChange(updatedFiles);

      // Create preview URLs for new files
      const newPreviews = new Map(previewUrls);
      validFiles.forEach((file) => {
        const url = URL.createObjectURL(file);
        newPreviews.set(file.name, url);
      });
      setPreviewUrls(newPreviews);
    }
  };

  /**
   * File input change handler.
   */
  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  /**
   * Drag and drop handlers.
   */
  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (disabled) return;

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  /**
   * Remove a single file from selection.
   */
  const handleRemove = (file: File) => {
    const updatedFiles = selectedFiles.filter((f) => f.name !== file.name);
    onFilesChange(updatedFiles);

    // Clean up preview URL
    const url = previewUrls.get(file.name);
    if (url) {
      URL.revokeObjectURL(url);
      const newPreviews = new Map(previewUrls);
      newPreviews.delete(file.name);
      setPreviewUrls(newPreviews);
    }
  };

  /**
   * Remove all files.
   */
  const handleClearAll = () => {
    // Clean up all preview URLs
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setPreviewUrls(new Map());
    onFilesChange([]);

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  /**
   * Open file picker.
   */
  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  /**
   * Format file size for display.
   */
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <div
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center transition-colors
          ${
            isDragging
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 bg-gray-50 hover:border-gray-400'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={!disabled ? handleBrowseClick : undefined}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
          onChange={handleFileInputChange}
          disabled={disabled}
          multiple
          className="hidden"
        />

        <Upload
          className={`w-12 h-12 mx-auto mb-4 ${
            isDragging ? 'text-blue-500' : 'text-gray-400'
          }`}
        />

        <h3 className="text-lg font-medium text-gray-900 mb-2">
          {isDragging ? 'Drop images here' : 'Upload multiple images'}
        </h3>

        <p className="text-sm text-gray-600 mb-4">
          Drag and drop or click to browse
        </p>

        <div className="text-xs text-gray-500 space-y-1">
          <p>Supported formats: PNG, JPG, JPEG, BMP, TIF, TIFF</p>
          <p>Maximum size per file: {(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)).toFixed(1)} MB</p>
          <p>Maximum batch size: {API_CONFIG.maxBatchSize} images</p>
        </div>
      </div>

      {/* Selected Files List */}
      {selectedFiles.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileImage className="w-5 h-5 text-gray-700" />
              <h4 className="text-sm font-semibold text-gray-900">
                Selected Images ({selectedFiles.length} / {API_CONFIG.maxBatchSize})
              </h4>
            </div>
            <button
              type="button"
              onClick={handleClearAll}
              disabled={disabled}
              className="text-sm text-red-600 hover:text-red-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Clear All
            </button>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {selectedFiles.map((file) => (
              <div
                key={file.name}
                className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
              >
                {/* Thumbnail */}
                <div className="flex-shrink-0">
                  {previewUrls.get(file.name) ? (
                    <img
                      src={previewUrls.get(file.name)}
                      alt={file.name}
                      className="w-12 h-12 object-cover rounded border border-gray-200"
                    />
                  ) : (
                    <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded border border-gray-300">
                      <ImageIcon className="w-6 h-6 text-gray-400" />
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(file.size)}
                  </p>
                </div>

                {/* Remove Button */}
                <button
                  type="button"
                  onClick={() => handleRemove(file)}
                  disabled={disabled}
                  className="flex-shrink-0 p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Remove"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validation Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
    </div>
  );
}
