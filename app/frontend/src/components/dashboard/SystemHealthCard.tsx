/**
 * System Health Card Component
 * Displays backend health status and connection information
 * Phase 6 - Step 6.5: Dashboard Component
 */

import { Activity, Server, RefreshCw } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Spinner } from '../common/Spinner';
import { ErrorMessage } from '../common/ErrorMessage';
import type { UseBackendHealthReturn } from '../../hooks/useBackendHealth';

interface SystemHealthCardProps {
  healthData: UseBackendHealthReturn;
}

export function SystemHealthCard({ healthData }: SystemHealthCardProps) {
  const { health, loading, error, refetch, isConnected } = healthData;

  return (
    <Card
      title="System Health"
      subtitle="Backend connection and application status"
    >
      {loading && !health ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="lg" />
        </div>
      ) : error && !health ? (
        <ErrorMessage error={error} onRetry={refetch} />
      ) : health ? (
        <div className="space-y-4">
          {/* Connection Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-gray-400" />
              <span className="text-sm font-medium text-gray-700">
                Backend Connection
              </span>
            </div>
            <Badge variant={isConnected ? 'success' : 'error'}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </Badge>
          </div>

          {/* Application Status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-gray-400" />
              <span className="text-sm font-medium text-gray-700">
                Application Status
              </span>
            </div>
            <Badge variant={health.status === 'ok' ? 'success' : 'warning'}>
              {health.status.toUpperCase()}
            </Badge>
          </div>

          {/* Divider */}
          <div className="border-t border-gray-200" />

          {/* Backend Info */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Application</span>
              <span className="font-medium text-gray-900">{health.app_name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Version</span>
              <span className="font-medium text-gray-900">{health.app_version}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Device</span>
              <span className="font-mono text-gray-900">{health.device}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Supported Categories</span>
              <span className="font-semibold text-blue-600">{health.supported_categories_count}</span>
            </div>
          </div>

          {/* Manual Refresh */}
          <button
            onClick={refetch}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 mt-4 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Refreshing...' : 'Refresh Status'}
          </button>
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          No health data available
        </div>
      )}
    </Card>
  );
}
