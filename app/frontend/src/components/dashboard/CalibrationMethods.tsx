/**
 * Calibration Methods Component
 * Displays supported calibration methods with descriptions
 * Phase 6 - Step 6.5: Dashboard Component
 */

import { Settings, Info } from 'lucide-react';
import { Card } from '../common/Card';
import type { CategoriesResponse } from '../../types/api';

interface CalibrationMethodsProps {
  categories: CategoriesResponse | null;
}

const calibrationDescriptions: Record<string, { label: string; description: string }> = {
  global_pooled_p99: {
    label: 'Global Pooled P99',
    description: '99th percentile over all normal validation pixels (default, lowest variance)',
  },
  img_bal_p99_cov95: {
    label: 'Image-Balanced P99 (95% Coverage)',
    description: '95th percentile of per-image p99 values (reduces per-image false positives)',
  },
  robust_med_2mad: {
    label: 'Robust Median + 2×MAD',
    description: 'Median(per-image p99) + 2 × 1.4826 × MAD (similar FP reduction with tighter stability)',
  },
};

export function CalibrationMethods({ categories }: CalibrationMethodsProps) {
  if (!categories) {
    return (
      <Card title="Calibration Methods" subtitle="Available threshold calibration strategies">
        <div className="text-center py-8 text-gray-500">
          Connect to backend to view calibration methods
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Calibration Methods"
      subtitle="Available threshold calibration strategies"
    >
      <div className="space-y-4">
        {categories.supported_calibration_methods.map((method) => {
          const info = calibrationDescriptions[method] || {
            label: method,
            description: 'Calibration method',
          };

          return (
            <div
              key={method}
              className="p-4 bg-gray-50 rounded-lg border border-gray-200"
            >
              <div className="flex items-start gap-3">
                <Settings className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900">{info.label}</h4>
                  <p className="text-sm text-gray-600 mt-1">{info.description}</p>
                  <code className="text-xs text-gray-500 mt-2 block font-mono">
                    {method}
                  </code>
                </div>
              </div>
            </div>
          );
        })}

        {/* Info Box */}
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex gap-2">
            <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-800">
              Calibration methods are selectable inference configurations for threshold determination.
              They are not production-certified absolute thresholds and should be validated for your specific use case.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
