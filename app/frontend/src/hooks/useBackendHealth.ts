/**
 * Custom hook for backend health monitoring
 * Fetches health status and polls periodically
 * Phase 6 - Step 6.5: Dashboard Backend Integration
 */

import { useEffect, useState } from 'react';
import { getHealth } from '../api';
import { ApiError } from '../utils/apiError';
import type { HealthResponse } from '../types/api';

export interface UseBackendHealthReturn {
  health: HealthResponse | null;
  loading: boolean;
  error: ApiError | null;
  refetch: () => Promise<void>;
  isConnected: boolean;
}

const POLL_INTERVAL = 30000; // 30 seconds

/**
 * Hook to fetch and monitor backend health status.
 * Automatically polls every 30 seconds while component is mounted.
 *
 * @example
 * ```tsx
 * const { health, loading, error, refetch, isConnected } = useBackendHealth();
 *
 * if (loading) return <Spinner />;
 * if (error) return <ErrorMessage error={error} onRetry={refetch} />;
 * if (!isConnected) return <div>Backend disconnected</div>;
 *
 * return <div>Status: {health.status}</div>;
 * ```
 */
export function useBackendHealth(): UseBackendHealthReturn {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const fetchHealth = async () => {
    try {
      const response = await getHealth();
      setHealth(response);
      setIsConnected(true);
      setError(null);
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError('Unknown error', 'UNKNOWN_ERROR');
      setError(apiError);
      setIsConnected(false);
      // Don't clear health on error - keep last known state
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    setLoading(true);
    await fetchHealth();
  };

  useEffect(() => {
    // Initial fetch
    fetchHealth();

    // Set up polling interval
    const interval = setInterval(fetchHealth, POLL_INTERVAL);

    // Cleanup on unmount
    return () => {
      clearInterval(interval);
    };
  }, []); // Empty dependency array - only run once on mount

  return {
    health,
    loading,
    error,
    refetch,
    isConnected,
  };
}
