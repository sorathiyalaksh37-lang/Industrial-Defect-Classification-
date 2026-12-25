/**
 * Frontend configuration constants loaded from environment variables.
 * See .env.example for available configuration options.
 */

export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  timeout: parseInt(import.meta.env.VITE_API_TIMEOUT_MS || '30000', 10),
  maxUploadSizeMB: parseFloat(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB || '10'),
  maxBatchSize: parseInt(import.meta.env.VITE_MAX_BATCH_SIZE || '16', 10),
} as const;

/**
 * Maximum upload size in bytes (derived from MB configuration).
 */
export const MAX_UPLOAD_SIZE_BYTES = API_CONFIG.maxUploadSizeMB * 1024 * 1024;

/**
 * Supported image file extensions (must match backend validation).
 */
export const ALLOWED_IMAGE_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.bmp',
  '.tif',
  '.tiff',
] as const;

/**
 * Supported image MIME types for client-side validation.
 */
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/bmp',
  'image/tiff',
] as const;
