/**
 * Model Status Card Component
 * Displays PatchCore model and memory bank status
 * Phase 6 - Step 6.5: Dashboard Component
 */

import { Brain, Database, AlertCircle } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import type { HealthResponse } from '../../types/api';

interface ModelStatusCardProps {
  health: HealthResponse | null;
}

export function ModelStatusCard({ health }: ModelStatusCardProps) {
  if (!health) {
    return (
      <Card title="Model Status" subtitle="PatchCore backbone and memory banks">
        <div className="text-center py-8 text-gray-500">
          Connect to backend to view model status
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Model Status"
      subtitle="PatchCore backbone and memory banks"
    >
      <div className="space-y-4">
        {/* Backbone Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">
              Backbone Loaded
            </span>
          </div>
          <Badge variant={health.backbone_loaded ? 'success' : 'neutral'}>
            {health.backbone_loaded ? 'Loaded' : 'Not Loaded'}
          </Badge>
        </div>

        {/* Device */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">
              Device
            </span>
          </div>
          <span className="text-sm font-mono text-gray-900 bg-gray-50 px-2 py-1 rounded">
            {health.device.toUpperCase()}
          </span>
        </div>

        {/* Cached Memory Banks */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">
              Cached Memory Banks
            </span>
          </div>
          <Badge variant={health.cached_memory_banks > 0 ? 'info' : 'neutral'}>
            {health.cached_memory_banks} / {health.supported_categories_count}
          </Badge>
        </div>

        {/* Info Box */}
        {!health.backbone_loaded && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex gap-2">
              <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-blue-800">
                The PatchCore backbone and memory banks load lazily on the first prediction.
                This is normal behavior and does not indicate an error.
              </p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
