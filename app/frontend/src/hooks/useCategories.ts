/**
 * Custom hook for fetching supported categories
 * Loads categories once on mount
 * Phase 6 - Step 6.5: Dashboard Backend Integration
 */

import { useEffect, useState } from 'react';
import { getCategories } from '../api';
import { ApiError } from '../utils/apiError';
import type { CategoriesResponse } from '../types/api';

export interface UseCategoriesReturn {
  categories: CategoriesResponse | null;
  loading: boolean;
  error: ApiError | null;
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch supported categories and configuration options.
 * Fetches once on mount, with manual refetch available.
 *
 * @example
 * ```tsx
 * const { categories, loading, error, refetch } = useCategories();
 *
 * if (loading) return <Spinner />;
 * if (error) return <ErrorMessage error={error} onRetry={refetch} />;
 * if (!categories) return null;
 *
 * return (
 *   <div>
 *     {categories.categories.map(cat => (
 *       <CategoryCard key={cat.name} category={cat} />
 *     ))}
 *   </div>
 * );
 * ```
 */
export function useCategories(): UseCategoriesReturn {
  const [categories, setCategories] = useState<CategoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const fetchCategories = async () => {
    try {
      const response = await getCategories();
      setCategories(response);
      setError(null);
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError('Unknown error', 'UNKNOWN_ERROR');
      setError(apiError);
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    setLoading(true);
    await fetchCategories();
  };

  useEffect(() => {
    fetchCategories();
  }, []); // Empty dependency array - only fetch once on mount

  return {
    categories,
    loading,
    error,
    refetch,
  };
}
