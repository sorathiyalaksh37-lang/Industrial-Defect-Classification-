/**
 * Supported Categories Component
 * Displays all 15 MVTec AD categories with their status
 * Phase 6 - Step 6.5: Dashboard Component
 */

import { Package, CheckCircle, XCircle, Layers } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Spinner } from '../common/Spinner';
import { ErrorMessage } from '../common/ErrorMessage';
import type { UseCategoriesReturn } from '../../hooks/useCategories';
import type { CategoryItem } from '../../types/api';

interface SupportedCategoriesProps {
  categoriesData: UseCategoriesReturn;
}

function CategoryCard({ category }: { category: CategoryItem }) {
  return (
    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors">
      <div className="flex items-center gap-3">
        {category.category_type === 'Object' ? (
          <Package className="w-5 h-5 text-blue-600" />
        ) : (
          <Layers className="w-5 h-5 text-purple-600" />
        )}
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900">{category.name}</span>
            <Badge variant="neutral" className="text-xs">
              {category.category_type}
            </Badge>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex items-center gap-1 text-xs">
              {category.memory_bank_available ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-gray-600">Memory Bank</span>
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-400">No Memory Bank</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs">
              {category.calibration_available ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-gray-600">Calibrated</span>
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-gray-400">Uncalibrated</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SupportedCategories({ categoriesData }: SupportedCategoriesProps) {
  const { categories, loading, error, refetch } = categoriesData;

  return (
    <Card
      title="Supported Categories"
      subtitle="15 MVTec AD product and texture categories"
    >
      {loading && !categories ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="lg" />
        </div>
      ) : error && !categories ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : categories ? (
        <div className="space-y-6">
          {/* Objects */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Package className="w-4 h-4" />
              Objects
              <Badge variant="info" className="ml-auto">
                {categories.categories.filter((c: CategoryItem) => c.category_type === 'Object').length}
              </Badge>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.categories
                .filter((cat: CategoryItem) => cat.category_type === 'Object')
                .map((cat: CategoryItem) => (
                  <CategoryCard key={cat.name} category={cat} />
                ))}
            </div>
          </div>

          {/* Textures */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              Textures
              <Badge variant="info" className="ml-auto">
                {categories.categories.filter((c: CategoryItem) => c.category_type === 'Texture').length}
              </Badge>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.categories
                .filter((cat: CategoryItem) => cat.category_type === 'Texture')
                .map((cat: CategoryItem) => (
                  <CategoryCard key={cat.name} category={cat} />
                ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          No category data available
        </div>
      )}
    </Card>
  );
}
