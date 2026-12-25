/**
 * API error handling utilities.
 * Provides structured error information for UI components.
 *
 * Phase 6 - Step 6.3: API Client Implementation
 */

import type { AxiosError } from 'axios';
import type { ErrorResponse } from '../types/api';

/**
 * Structured API error with categorized error types.
 */
export class ApiError extends Error {
  /**
   * Error category for UI-friendly handling.
   */
  public readonly type:
    | 'NETWORK_ERROR' // No response from server
    | 'TIMEOUT_ERROR' // Request timeout
    | 'BACKEND_ERROR' // HTTP error response from backend
    | 'UNKNOWN_ERROR'; // Unexpected error

  /**
   * HTTP status code (if available).
   */
  public readonly status?: number;

  /**
   * Backend ErrorResponse data (if available).
   */
  public readonly errorResponse?: ErrorResponse;

  /**
   * Request ID for tracking (if available).
   */
  public readonly requestId?: string;

  constructor(
    message: string,
    type: ApiError['type'],
    status?: number,
    errorResponse?: ErrorResponse
  ) {
    super(message);
    this.name = 'ApiError';
    this.type = type;
    this.status = status;
    this.errorResponse = errorResponse;
    this.requestId = errorResponse?.request_id ?? undefined;

    // Maintains proper stack trace for where error was thrown (V8 only)
    if ('captureStackTrace' in Error && typeof (Error as any).captureStackTrace === 'function') {
      (Error as any).captureStackTrace(this, ApiError);
    }
  }

  /**
   * User-friendly error message suitable for display.
   */
  public getUserMessage(): string {
    if (this.errorResponse?.message) {
      return this.errorResponse.message;
    }

    switch (this.type) {
      case 'NETWORK_ERROR':
        return 'Unable to connect to the server. Please check your connection and try again.';
      case 'TIMEOUT_ERROR':
        return 'Request timed out. The server may be busy, please try again.';
      case 'BACKEND_ERROR':
        if (this.status === 400) {
          return 'Invalid request. Please check your input and try again.';
        }
        if (this.status === 503) {
          return 'Service temporarily unavailable. Please try again later.';
        }
        if (this.status && this.status >= 500) {
          return 'Server error occurred. Please try again later.';
        }
        return this.message;
      case 'UNKNOWN_ERROR':
        return 'An unexpected error occurred. Please try again.';
      default:
        return this.message;
    }
  }

  /**
   * Check if error is due to invalid image file.
   */
  public isInvalidImage(): boolean {
    return this.errorResponse?.error_code === 'INVALID_IMAGE';
  }

  /**
   * Check if error is due to model/memory bank unavailability.
   */
  public isServiceUnavailable(): boolean {
    return (
      this.status === 503 ||
      this.errorResponse?.error_code === 'MODEL_UNAVAILABLE' ||
      this.errorResponse?.error_code === 'MEMORY_BANK_UNAVAILABLE'
    );
  }

  /**
   * Check if error is due to network/connection issues.
   */
  public isNetworkError(): boolean {
    return this.type === 'NETWORK_ERROR' || this.type === 'TIMEOUT_ERROR';
  }
}

/**
 * Convert Axios error to structured ApiError.
 *
 * @param error - Axios error from API request
 * @returns Structured ApiError instance
 */
export function handleApiError(error: unknown): ApiError {
  // Not an Axios error
  if (!isAxiosError(error)) {
    return new ApiError(
      error instanceof Error ? error.message : 'Unknown error occurred',
      'UNKNOWN_ERROR'
    );
  }

  const axiosError = error as AxiosError<ErrorResponse>;

  // Backend responded with error status
  if (axiosError.response) {
    const status = axiosError.response.status;
    const errorResponse = axiosError.response.data;

    // Backend returned structured ErrorResponse
    if (isErrorResponse(errorResponse)) {
      return new ApiError(
        errorResponse.message,
        'BACKEND_ERROR',
        status,
        errorResponse
      );
    }

    // Backend error without structured response
    return new ApiError(
      `HTTP ${status}: ${axiosError.message}`,
      'BACKEND_ERROR',
      status
    );
  }

  // Request timeout
  if (axiosError.code === 'ECONNABORTED' || axiosError.message.includes('timeout')) {
    return new ApiError('Request timeout', 'TIMEOUT_ERROR');
  }

  // Network error (no response received)
  if (axiosError.request) {
    return new ApiError('Network error: Unable to reach server', 'NETWORK_ERROR');
  }

  // Request setup error
  return new ApiError(
    `Request setup error: ${axiosError.message}`,
    'UNKNOWN_ERROR'
  );
}

/**
 * Type guard for Axios error.
 */
function isAxiosError(error: unknown): error is AxiosError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'isAxiosError' in error &&
    error.isAxiosError === true
  );
}

/**
 * Type guard for backend ErrorResponse.
 */
function isErrorResponse(data: unknown): data is ErrorResponse {
  return (
    typeof data === 'object' &&
    data !== null &&
    'error_code' in data &&
    'message' in data &&
    typeof (data as ErrorResponse).error_code === 'string' &&
    typeof (data as ErrorResponse).message === 'string'
  );
}
