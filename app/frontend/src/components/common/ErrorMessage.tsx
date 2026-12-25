/**
 * Error Message Component
 * Displays error messages with retry action
 * Phase 6 - Step 6.5: Common Component
 */

import { AlertCircle, RefreshCw } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface ErrorMessageProps {
  error: ApiError | Error | string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorMessage({ error, onRetry, className = '' }: ErrorMessageProps) {
  const errorMessage =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? 'getUserMessage' in error
        ? (error as ApiError).getUserMessage()
        : error.message
      : 'An unexpected error occurred';

  return (
    <div className={`flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm text-red-800">{errorMessage}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-700 hover:text-red-900 hover:bg-red-100 rounded transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      )}
    </div>
  );
}
