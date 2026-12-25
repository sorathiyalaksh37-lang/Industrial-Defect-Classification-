/**
 * Image Upload Component
 * Drag-and-drop and file picker for single image upload
 * Phase 6 - Step 6.6: Single Image Inspection
 */

import { useState, useRef } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { Upload, X, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE_BYTES } from '../../config/constants';

interface ImageUploadProps {
  /**
   * Selected image file (controlled component).
   */
  selectedFile: File | null;

  /**
   * Callback when file is selected or changed.
   */
  onFileSelect: (file: File | null) => void;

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
 * Reusable image upload component with drag-and-drop support.
 *
 * Features:
 * - Drag and drop upload
 * - File picker
 * - Image preview
 * - File size and name display
 * - Remove/replace file
 * - Client-side validation (file type and size)
 *
 * @example
 * ```tsx
 * const [file, setFile] = useState<File | null>(null);
 * const [error, setError] = useState('');
 *
 * return (
 *   <ImageUpload
 *     selectedFile={file}
 *     onFileSelect={(f) => {
 *       setFile(f);
 *       setError('');
 *     }}
 *     error={error}
 *     disabled={isSubmitting}
 *   />
 * );
 * ```
 */
export function ImageUpload({
  selectedFile,
  onFileSelect,
  disabled = false,
  error,
}: ImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Validate file type and size against backend configuration.
   */
  const validateFile = (file: File): string | null => {
    // Check file extension
    const fileName = file.name.toLowerCase();
    const hasValidExtension = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
      fileName.endsWith(ext)
    );

    if (!hasValidExtension) {
      return `Invalid file type. Supported formats: ${ALLOWED_IMAGE_EXTENSIONS.join(', ')}`;
    }

    // Check file size
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      const maxSizeMB = MAX_UPLOAD_SIZE_BYTES / (1024 * 1024);
      return `File size exceeds ${maxSizeMB.toFixed(1)} MB limit`;
    }

    // Additional MIME type check
    if (!file.type.startsWith('image/')) {
      return 'Selected file is not a valid image';
    }

    return null;
  };

  /**
   * Handle file selection (from picker or drop).
   */
  const handleFile = (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      onFileSelect(null);
      setPreviewUrl(null);
      // Parent component should display error via error prop
      return;
    }

    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    onFileSelect(file);
  };

  /**
   * File input change handler.
   */
  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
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

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  /**
   * Remove selected file and clear preview.
   */
  const handleRemove = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    onFileSelect(null);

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

  // Cleanup preview URL on unmount
  if (previewUrl && !selectedFile) {
    URL.revokeObjectURL(previewUrl);
  }

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      {!selectedFile ? (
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
            className="hidden"
          />

          <Upload
            className={`w-12 h-12 mx-auto mb-4 ${
              isDragging ? 'text-blue-500' : 'text-gray-400'
            }`}
          />

          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {isDragging ? 'Drop image here' : 'Upload product image'}
          </h3>

          <p className="text-sm text-gray-600 mb-4">
            Drag and drop or click to browse
          </p>

          <div className="text-xs text-gray-500 space-y-1">
            <p>Supported formats: PNG, JPG, JPEG, BMP, TIF, TIFF</p>
            <p>Maximum size: {(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)).toFixed(1)} MB</p>
          </div>
        </div>
      ) : (
        /* Image Preview */
        <div className="border-2 border-gray-200 rounded-lg p-4 bg-white">
          <div className="flex items-start gap-4">
            {/* Preview Image */}
            <div className="flex-shrink-0">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-32 h-32 object-cover rounded-lg border border-gray-200"
                />
              ) : (
                <div className="w-32 h-32 flex items-center justify-center bg-gray-100 rounded-lg border border-gray-200">
                  <ImageIcon className="w-12 h-12 text-gray-400" />
                </div>
              )}
            </div>

            {/* File Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>

                {/* Remove Button */}
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={disabled}
                  className="flex-shrink-0 p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Remove image"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Replace Button */}
              <button
                type="button"
                onClick={handleBrowseClick}
                disabled={disabled}
                className="mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Replace image
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
                onChange={handleFileInputChange}
                disabled={disabled}
                className="hidden"
              />
            </div>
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
